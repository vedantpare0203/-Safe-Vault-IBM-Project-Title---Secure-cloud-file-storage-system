import { S3Client } from "@aws-sdk/client-s3";

/**
 * S3-compatible client.
 *
 * In local development (USE_AWS_S3 !== "true") this connects to MinIO.
 * In production, set USE_AWS_S3=true, clear S3_ENDPOINT, set
 * S3_FORCE_PATH_STYLE=false, and provide real AWS credentials.
 */

const useAwsS3 = process.env.USE_AWS_S3 === "true";

export const s3Client = new S3Client({
  region: process.env.S3_REGION ?? "us-east-1",

  // MinIO needs an explicit endpoint; real S3 uses the default.
  ...(useAwsS3
    ? {}
    : { endpoint: process.env.S3_ENDPOINT ?? "http://localhost:9000" }),

  // MinIO requires path-style; S3 uses virtual-hosted-style.
  forcePathStyle: process.env.S3_FORCE_PATH_STYLE === "true",

  credentials: {
    accessKeyId: process.env.S3_ACCESS_KEY ?? "minioadmin",
    secretAccessKey: process.env.S3_SECRET_KEY ?? "minioadmin",
  },
});

export const S3_BUCKET = process.env.S3_BUCKET ?? "secure-vault";

/** Presigned URL expiry in seconds. Spec: <= 5 minutes. */
export const PRESIGN_EXPIRY_SECONDS = 300;
