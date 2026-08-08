"use server";

import { s3Client } from "@/lib/s3";
import { PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { recordAuditEvent } from "@/lib/audit";
import { getRequestContext } from "@/lib/request-context";

const BUCKET = process.env.S3_BUCKET || "secure-vault";

export async function getUploadUrl(fileId: string, contentType: string) {
  await requireSession();
  const command = new PutObjectCommand({
    Bucket: BUCKET,
    Key: fileId,
    ContentType: contentType,
  });
  return getSignedUrl(s3Client, command, { expiresIn: 3600 });
}

export async function getDownloadUrl(fileId: string) {
  const user = await requireSession();
  const { ip, userAgent } = await getRequestContext();

  // Verify access
  const hasAccess = await prisma.fileKey.findFirst({
    where: { fileId, granteeId: user.id }
  });
  if (!hasAccess) throw new Error("Access denied");

  const command = new GetObjectCommand({
    Bucket: BUCKET,
    Key: fileId,
  });

  await recordAuditEvent({
    actorId: user.id,
    action: "FILE_DOWNLOAD",
    fileId,
    ip,
    userAgent,
  });

  return getSignedUrl(s3Client, command, { expiresIn: 3600 });
}

export async function registerFile(
  fileId: string,
  encryptedMetadata: string,
  ciphertextSize: number,
  chunkCount: number,
  contentHash: string,
  wrappedDek: string,
  folderId?: string
) {
  const user = await requireSession();

  const file = await prisma.fileObject.create({
    data: {
      id: fileId,
      ownerId: user.id,
      folderId: folderId || null,
      encryptedMetadata,
      ciphertextSize: BigInt(ciphertextSize),
      chunkCount,
      contentHash,
      storageKey: fileId,
    }
  });

  await prisma.fileKey.create({
    data: {
      fileId,
      granteeId: user.id,
      wrappedDek,
      wrapAlgo: "MK",
    }
  });

  const { ip, userAgent } = await getRequestContext();
  await recordAuditEvent({
    actorId: user.id,
    action: "FILE_UPLOAD",
    fileId,
    ip,
    userAgent,
  });

  return file;
}

export async function getFiles() {
  const user = await requireSession();
  
  return prisma.fileObject.findMany({
    where: { ownerId: user.id },
    include: {
      fileKeys: { where: { granteeId: user.id } }
    },
    orderBy: { createdAt: 'desc' }
  });
}

export async function deleteFile(fileId: string) {
  const user = await requireSession();
  const { ip, userAgent } = await getRequestContext();

  const hasAccess = await prisma.fileKey.findFirst({
    where: { fileId, granteeId: user.id }
  });
  if (!hasAccess) throw new Error("Access denied");

  await prisma.fileObject.delete({ where: { id: fileId } });

  const command = new DeleteObjectCommand({
    Bucket: BUCKET,
    Key: fileId,
  });
  await s3Client.send(command);

  await recordAuditEvent({
    actorId: user.id,
    action: "FILE_DELETE",
    fileId,
    ip,
    userAgent,
  });
}
