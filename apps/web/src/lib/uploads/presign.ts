import "server-only";

import {
  type StorageScope,
  isS3Configured,
  kindOf,
  buildKey,
  visibilityFor,
  presignPutUrl,
  makeRef,
} from "@/lib/s3";

const MAX_SIZES: Record<string, number> = {
  image: 10 * 1024 * 1024,
  pdf: 50 * 1024 * 1024,
  video: 1000 * 1024 * 1024,
  audio: 100 * 1024 * 1024,
  file: 50 * 1024 * 1024,
};

const ALLOWED_EXTENSIONS =
  /\.(pdf|doc|docx|xls|xlsx|ppt|pptx|png|jpe?g|webp|gif|svg|mp4|mov|webm|mp3|wav|m4a|aac|txt|csv|json|zip)$/i;

export const UPLOAD_SCOPES: StorageScope[] = [
  "courses",
  "resources",
  "stories",
  "scholarships",
  "blogs",
  "mock-tests",
  "seminars",
  "practice",
];

const MIME_BY_EXT: Record<string, string> = {
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ppt: "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  mp3: "audio/mpeg",
  wav: "audio/wav",
  m4a: "audio/mp4",
  aac: "audio/aac",
  zip: "application/zip",
  txt: "text/plain",
  csv: "text/csv",
  json: "application/json",
  mp4: "video/mp4",
  mov: "video/quicktime",
  webm: "video/webm",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
  svg: "image/svg+xml",
};

function extOf(name: string) {
  const i = name.lastIndexOf(".");
  return i === -1 ? "" : name.slice(i + 1).toLowerCase();
}

function sanitizeContentType(value: string | undefined, fileName: string): string {
  const fromClient = (value ?? "").trim().toLowerCase();
  if (
    fromClient.length <= 120 &&
    /^[a-z0-9!#$&^_.+*\/-]+(?:; *[a-z0-9!#$&^_.+=:",-]+)*$/.test(fromClient)
  ) {
    return fromClient;
  }
  return MIME_BY_EXT[extOf(fileName)] ?? "application/octet-stream";
}

export type PresignResult =
  | {
      ok: true;
      uploadUrl: string;
      contentType: string;
      ref: string;
      key: string;
      visibility: string;
      expiresIn: number;
    }
  | { ok: false; status: number; error: string };

/**
 * Mint a direct-to-S3 PUT URL. Shared by the admin upload route and the MCP
 * `create_upload_url` tool so both enforce the same extension/size rules.
 */
export async function presignUpload(body: Record<string, unknown>): Promise<PresignResult> {
  if (!isS3Configured()) {
    return {
      ok: false,
      status: 501,
      error: "S3 storage is not configured. Set AWS_REGION, S3_BUCKET and AWS access keys.",
    };
  }

  const scope = (body?.scope ?? "") as string;
  const use = body?.use === "thumbnail" ? "thumbnail" : "file";
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const size = typeof body?.size === "number" ? body.size : 0;
  const contentType = typeof body?.contentType === "string" ? body.contentType : undefined;

  if (!UPLOAD_SCOPES.includes(scope as StorageScope)) {
    return { ok: false, status: 400, error: "Invalid upload scope" };
  }
  if (!name) {
    return { ok: false, status: 400, error: "File name is required" };
  }
  if (!ALLOWED_EXTENSIONS.test(name)) {
    return {
      ok: false,
      status: 400,
      error: "File type not allowed. Upload a PDF, image, video, audio or document.",
    };
  }

  const kind = kindOf(name);
  if (size <= 0) {
    return { ok: false, status: 400, error: "File is empty" };
  }
  if (size > MAX_SIZES[kind]) {
    return {
      ok: false,
      status: 400,
      error: `File too large. Max ${Math.round(MAX_SIZES[kind] / 1024 / 1024)}MB for this type.`,
    };
  }

  const visibility = visibilityFor(scope as StorageScope, kind, use);
  const key = buildKey(scope as StorageScope, name, use);
  const finalContentType = sanitizeContentType(contentType, name);
  const uploadUrl = await presignPutUrl(key, finalContentType, size);
  const ref = makeRef(key, visibility);

  return {
    ok: true,
    uploadUrl,
    contentType: finalContentType,
    ref,
    key,
    visibility,
    expiresIn: 900,
  };
}
