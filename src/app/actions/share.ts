"use server";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { recordAuditEvent } from "@/lib/audit";

export async function getRecipientPublicKey(email: string) {
  await requireSession();
  const user = await prisma.user.findFirst({ 
    where: { email: { equals: email, mode: 'insensitive' } } 
  });
  if (!user) {
    throw new Error(`No Secure Vault account exists for ${email}. They must create an account first.`);
  }
  return { id: user.id, rsaPublicKey: user.rsaPublicKey };
}

export async function createShare(
  fileId: string,
  recipientId: string,
  wrappedDekRsa: string
) {
  const user = await requireSession();
  
  // Verify owner
  const file = await prisma.fileObject.findUnique({ where: { id: fileId } });
  if (!file || file.ownerId !== user.id) throw new Error("Not authorized");

  // Create share record
  await prisma.share.upsert({
    where: { fileId_granteeId: { fileId, granteeId: recipientId } },
    update: { permission: "VIEW" },
    create: {
      fileId,
      granteeId: recipientId,
      permission: "VIEW"
    }
  });

  // Give access key (wrapped with recipient's RSA public key)
  await prisma.fileKey.upsert({
    where: { fileId_granteeId_wrapAlgo: { fileId, granteeId: recipientId, wrapAlgo: "RSA" } },
    update: { wrappedDek: wrappedDekRsa },
    create: { fileId, granteeId: recipientId, wrappedDek: wrappedDekRsa, wrapAlgo: "RSA" }
  });

  await recordAuditEvent({
    actorId: user.id,
    action: "SHARE_CREATE",
    fileId,
    ip: "unknown",
    userAgent: "unknown",
  });
}

export async function getSharedFiles() {
  const user = await requireSession();
  
  return prisma.share.findMany({
    where: { granteeId: user.id },
    include: {
      file: {
        include: {
          fileKeys: { where: { granteeId: user.id, wrapAlgo: "RSA" } },
          owner: { select: { email: true } }
        }
      }
    },
    orderBy: { createdAt: 'desc' }
  });
}

export async function getFileShares(fileId: string) {
  const user = await requireSession();
  
  // Verify owner
  const file = await prisma.fileObject.findUnique({ where: { id: fileId } });
  if (!file || file.ownerId !== user.id) throw new Error("Not authorized");

  return prisma.share.findMany({
    where: { fileId },
    include: {
      grantee: { select: { email: true } }
    },
    orderBy: { createdAt: 'desc' }
  });
}

export async function revokeShare(shareId: string) {
  const user = await requireSession();
  
  const share = await prisma.share.findUnique({ 
    where: { id: shareId },
    include: { file: true }
  });
  
  if (!share || share.file.ownerId !== user.id) throw new Error("Not authorized");

  // Delete the share record
  await prisma.share.delete({ where: { id: shareId } });

  // Delete the recipient's RSA wrapped key
  await prisma.fileKey.deleteMany({
    where: {
      fileId: share.fileId,
      granteeId: share.granteeId,
      wrapAlgo: "RSA"
    }
  });

  await recordAuditEvent({
    actorId: user.id,
    action: "SHARE_REVOKE",
    fileId: share.fileId,
    ip: "unknown",
    userAgent: "unknown",
  });
}
