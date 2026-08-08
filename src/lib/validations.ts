import { z } from "zod/v4";

// ============================================================================
// Zod Schemas — Validate every request payload at the edge of the server.
// ============================================================================

// --- Auth ---

export const signupSchema = z.object({
  email: z.email().max(255),
  loginVerifier: z.string().min(1).max(1024),
  kdfSalt: z.string().min(32).max(64), // hex-encoded 16-byte salt
  wrappedMasterKey: z.string().min(1).max(4096),
  wrappedMasterKeyByRecovery: z.string().min(1).max(4096),
  rsaPublicKey: z.string().min(1).max(8192),
  encryptedRsaPrivateKey: z.string().min(1).max(16384),
});

export const loginSchema = z.object({
  email: z.email().max(255),
  loginVerifier: z.string().min(1).max(1024),
});

export const changePassphraseSchema = z.object({
  currentLoginVerifier: z.string().min(1).max(1024),
  newLoginVerifier: z.string().min(1).max(1024),
  newWrappedMasterKey: z.string().min(1).max(4096),
  newKdfSalt: z.string().min(32).max(64),
});

export const recoverAccountSchema = z.object({
  email: z.email().max(255),
  recoveryCode: z.string().min(1).max(256),
  newLoginVerifier: z.string().min(1).max(1024),
  newWrappedMasterKey: z.string().min(1).max(4096),
  newKdfSalt: z.string().min(32).max(64),
});

// --- Files ---

export const createFileSchema = z.object({
  storageKey: z.string().uuid(),
  encryptedMetadata: z.string().min(1).max(65536),
  ciphertextSize: z.number().int().positive(),
  chunkCount: z.number().int().positive(),
  contentHash: z.string().min(64).max(128),
  wrappedDek: z.string().min(1).max(4096),
  folderId: z.string().uuid().optional(),
});

export const presignUploadSchema = z.object({
  storageKey: z.string().uuid(),
  contentLength: z.number().int().positive().max(5_368_709_120), // 5 GiB max
});

export const presignDownloadSchema = z.object({
  fileId: z.string().uuid(),
});

// --- Folders ---

export const createFolderSchema = z.object({
  encryptedName: z.string().min(1).max(4096),
  parentId: z.string().uuid().optional(),
});

export const renameFolderSchema = z.object({
  encryptedName: z.string().min(1).max(4096),
});

// --- Sharing ---

export const shareFileSchema = z.object({
  fileId: z.string().uuid(),
  granteeEmail: z.email().max(255),
  permission: z.enum(["VIEW", "DOWNLOAD"]),
  wrappedDek: z.string().min(1).max(4096), // DEK wrapped with grantee's RSA pub
  expiresAt: z.iso.datetime().optional(),
});

export const revokeShareSchema = z.object({
  shareId: z.string().uuid(),
});

// --- Audit ---

export const auditQuerySchema = z.object({
  fileId: z.string().uuid().optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(50),
});
