import assert from "node:assert/strict";
import { test } from "node:test";

import { createS3Client, presignPut, s3ClientConfig } from "./s3-presign.ts";

const env = {
  region: "eu-north-1",
  accessKeyId: "AKIAIOSFODNN7EXAMPLE",
  secretAccessKey: "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY",
};

test("the client only computes a request checksum when the service requires one", () => {
  const config = s3ClientConfig(env);
  assert.equal(config.requestChecksumCalculation, "WHEN_REQUIRED");
  assert.equal(config.region, "eu-north-1");
  assert.equal(config.credentials.accessKeyId, env.accessKeyId);
});

test("a presigned PUT URL carries no checksum parameters", async () => {
  const client = createS3Client(env);
  const url = await presignPut(client, {
    bucket: "flybridge-media",
    key: "private/courses/videos/lesson-01-ab12cd.mp4",
    contentType: "video/mp4",
    size: 12_345_678,
  });

  const params = new URL(url).searchParams;
  assert.equal(params.get("x-amz-checksum-crc32"), null);
  assert.equal(params.get("x-amz-sdk-checksum-algorithm"), null);
  assert.equal(params.get("x-amz-checksum-crc32c"), null);
  assert.equal(params.get("x-amz-checksum-sha256"), null);
  // The upload is still signed and scoped to the object.
  assert.ok(params.get("X-Amz-Signature"));
  assert.ok(url.includes("flybridge-media"));
  assert.ok(url.includes("lesson-01-ab12cd.mp4"));
});

test("the signature covers content-length, and content-type is left unsigned", async () => {
  const client = createS3Client(env);
  const url = await presignPut(client, {
    bucket: "flybridge-media",
    key: "public/resources/pdfs/guide-ab12cd.pdf",
    contentType: "application/pdf",
    size: 1024,
  });

  const signed = new URL(url).searchParams.get("X-Amz-SignedHeaders") ?? "";
  assert.ok(signed.includes("content-length"), `signed headers were: ${signed}`);
  // The presigner marks content-type unsignable, so the browser's Content-Type
  // header cannot break the signature; the length must match the presigned size.
  assert.ok(!signed.includes("content-type"), `signed headers were: ${signed}`);
});
