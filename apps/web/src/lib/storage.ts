import "server-only";
import type { GetObjectCommandOutput } from "@aws-sdk/client-s3";
import { GetObjectCommand } from "@aws-sdk/client-s3";
import { destroyAsset } from "./cloudinary";
import { S3_BUCKET, S3_REGION, isS3Configured, presignGetUrl, deleteObject, s3Client } from "./s3";

export function parseS3Ref(ref: string): { bucket: string; key: string } | null {
  if (!ref.startsWith("s3://")) return null;
  const rest = ref.slice("s3://".length);
  const slash = rest.indexOf("/");
  if (slash === -1) return null;
  return { bucket: rest.slice(0, slash), key: rest.slice(slash + 1) };
}

export function isS3Ref(ref?: string | null): boolean {
  return Boolean(ref && ref.startsWith("s3://"));
}

/** A bare object key stored directly (e.g. in a `publicId` field). */
export function isS3Key(ref?: string | null): boolean {
  return Boolean(ref && (ref.startsWith("public/") || ref.startsWith("private/")));
}

/** True when a value points at media this app can delete (S3 ref, key or
 *  public bucket URL). External/YouTube links are deliberately excluded. */
export function isStoredMediaRef(ref?: string | null): boolean {
  return Boolean(isS3Ref(ref) || (ref && (isS3Key(ref) || parsePublicObjectUrl(ref))));
}

/**
 * Public images are persisted as a full S3 object URL
 * (`https://<bucket>.s3.<region>.amazonaws.com/<key>`). Parse that back to the
 * object key so `deleteMediaRef` can find and delete the object.
 */
function parsePublicObjectUrl(ref: string): string | null {
  try {
    const url = new URL(ref);
    const host = `${S3_BUCKET}.s3.${S3_REGION}.amazonaws.com`;
    if (url.host.toLowerCase() === host.toLowerCase()) {
      return decodeURIComponent(url.pathname.replace(/^\/+/, ""));
    }
    return null;
  } catch {
    return null;
  }
}

export function s3KeyOf(ref: string): string {
  const parsed = parseS3Ref(ref);
  return parsed ? parsed.key : ref;
}

/** Sign a private S3 ref for playback/download (no-op for legacy http URLs). */
export async function signMediaUrl(
  ref?: string | null,
  ttlSeconds = 6 * 60 * 60,
  options?: { contentDisposition?: string; contentType?: string }
): Promise<string> {
  if (!ref || !isS3Ref(ref) || !isS3Configured()) return ref ?? "";
  return presignGetUrl(s3KeyOf(ref), ttlSeconds, options);
}

export async function getS3Object(
  ref: string
): Promise<{
  stream: ReadableStream | null;
  contentLength?: number;
  contentType?: string;
}> {
  const output: GetObjectCommandOutput = await s3Client().send(
    new GetObjectCommand({ Bucket: S3_BUCKET, Key: s3KeyOf(ref) })
  );
  const body = output.Body as (GetObjectCommandOutput["Body"] & { transformToWebStream?: () => ReadableStream }) | undefined;
  const stream = body?.transformToWebStream
    ? body.transformToWebStream()
    : null;
  return { stream, contentLength: output.ContentLength, contentType: output.ContentType };
}

/** Fetch an S3 object with an optional HTTP `Range` header (used for video
 *  streaming). Returns the stream plus the metadata needed to build a proper
 *  `206 Partial Content` response. */
export async function getS3ObjectRange(
  ref: string,
  range?: string
): Promise<{
  stream: ReadableStream | null;
  contentLength?: number;
  contentType?: string;
  contentRange?: string;
  statusCode?: number;
}> {
  const command = new GetObjectCommand({
    Bucket: S3_BUCKET,
    Key: s3KeyOf(ref),
    ...(range ? { Range: range } : {}),
  });
  const output = await s3Client().send(command);
  const body = output.Body as (GetObjectCommandOutput["Body"] & { transformToWebStream?: () => ReadableStream }) | undefined;
  const stream = body?.transformToWebStream
    ? body.transformToWebStream()
    : null;
  return {
    stream,
    contentLength: output.ContentLength,
    contentType: output.ContentType,
    contentRange: output.ContentRange,
    statusCode: output.$metadata.httpStatusCode,
  };
}

/** Delete a stored media reference. New S3 refs/keys go to the bucket; legacy
 *  Cloudinary publicIds keep using the existing destroy path. */
export async function deleteMediaRef(ref?: string | null, resourceType?: string): Promise<void> {
  if (!ref) return;
  if (isS3Ref(ref)) {
    if (isS3Configured()) await deleteObject(s3KeyOf(ref));
    return;
  }
  if (isS3Key(ref)) {
    if (isS3Configured()) await deleteObject(ref);
    return;
  }
  const publicKey = parsePublicObjectUrl(ref);
  if (publicKey) {
    if (isS3Configured()) await deleteObject(publicKey);
    return;
  }
  await destroyAsset(ref, resourceType);
}

/** Delete many media refs, never throwing — a failed delete must not break the
 *  update/delete that triggered it. */
export async function deleteMediaRefs(refs: (string | null | undefined)[]): Promise<void> {
  await Promise.all(refs.filter((r): r is string => Boolean(r)).map((r) => deleteMediaRef(r).catch(() => {})));
}

/**
 * Recursively collect media references from an arbitrary JSON value (e.g. a
 * mock-test's `content` object). Only strings that point at storage are kept:
 * `s3://…` refs, bare `public/`/`private/` keys, or public S3 object URLs.
 * Plain text (passages, prompts) is ignored, so nothing is accidentally deleted.
 */
export function collectMediaRefs(value: unknown, into: string[] = []): string[] {
  if (typeof value === "string") {
    if (isS3Ref(value) || isS3Key(value) || parsePublicObjectUrl(value)) into.push(value);
    return into;
  }
  if (Array.isArray(value)) {
    for (const item of value) collectMediaRefs(item, into);
    return into;
  }
  if (value && typeof value === "object") {
    for (const v of Object.values(value)) collectMediaRefs(v, into);
    return into;
  }
  return into;
}