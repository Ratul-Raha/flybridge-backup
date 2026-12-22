import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

/**
 * S3 client configuration and PUT presigning.
 *
 * Kept free of `server-only` so the presigned URL can be unit-tested: signing
 * is a local operation, it never talks to AWS.
 */

export type S3Env = {
  region?: string;
  accessKeyId?: string;
  secretAccessKey?: string;
};

export function s3ClientConfig(env: S3Env) {
  return {
    region: env.region ?? "eu-north-1",
    credentials: {
      accessKeyId: env.accessKeyId ?? "",
      secretAccessKey: env.secretAccessKey ?? "",
    },
    /**
     * The SDK's default (`WHEN_SUPPORTED`) makes the flexible-checksums
     * middleware add `x-amz-sdk-checksum-algorithm: CRC32` and an
     * `x-amz-checksum-crc32` header before signing. When presigning there is no
     * body yet, so the checksum is that of an empty payload (`AAAAAA==`), the
     * presigner hoists it into the query string, and S3 then rejects every
     * real upload with a checksum mismatch. PutObject does not require a
     * checksum, so only compute one when the service asks for it.
     */
    requestChecksumCalculation: "WHEN_REQUIRED" as const,
  };
}

export function createS3Client(env: S3Env): S3Client {
  return new S3Client(s3ClientConfig(env));
}

export async function presignPut(
  client: S3Client,
  input: { bucket: string; key: string; contentType: string; size: number; expiresIn?: number },
): Promise<string> {
  return getSignedUrl(
    client,
    new PutObjectCommand({
      Bucket: input.bucket,
      Key: input.key,
      ContentType: input.contentType,
      ContentLength: input.size,
    }),
    { expiresIn: input.expiresIn ?? 15 * 60 },
  );
}
