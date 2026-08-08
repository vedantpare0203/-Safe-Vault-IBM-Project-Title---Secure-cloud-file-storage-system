import { prisma } from "./db";

/**
 * Append-only audit log helper.
 *
 * Every file operation (upload, download, share, revoke, delete) must call
 * this to record the event. The log is never modified or deleted — it is
 * the chain-of-custody foundation for compliance.
 */

export type AuditAction =
  | "SIGNUP"
  | "LOGIN"
  | "LOGOUT"
  | "LOCK"
  | "UNLOCK"
  | "CHANGE_PASSPHRASE"
  | "RECOVER_ACCOUNT"
  | "FILE_UPLOAD"
  | "FILE_DOWNLOAD"
  | "FILE_DELETE"
  | "FILE_RESTORE"
  | "FILE_PERMANENT_DELETE"
  | "FILE_RENAME"
  | "FILE_PREVIEW"
  | "FOLDER_CREATE"
  | "FOLDER_RENAME"
  | "FOLDER_DELETE"
  | "SHARE_CREATE"
  | "SHARE_REVOKE"
  | "SHARE_ACCESS";

export async function recordAuditEvent({
  actorId,
  action,
  fileId,
  ip,
  userAgent,
}: {
  actorId: string;
  action: AuditAction;
  fileId?: string;
  ip: string;
  userAgent: string;
}): Promise<void> {
  await prisma.auditEvent.create({
    data: {
      actorId,
      action,
      fileId: fileId ?? null,
      ip,
      userAgent,
    },
  });
}
