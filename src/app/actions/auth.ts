"use server";

import { prisma } from "@/lib/db";
import { createSession, destroySession } from "@/lib/auth";
import { hash, verify } from "@node-rs/argon2";
import { randomBytes } from "crypto";
import { recordAuditEvent } from "@/lib/audit";
import { getRequestContext } from "@/lib/request-context";

export async function getLoginSalt(email: string) {
  const user = await prisma.user.findUnique({ where: { email } });
  if (user) return user.kdfSalt;
  // Return fake salt to prevent email enumeration
  return randomBytes(16).toString("hex");
}

export async function login(email: string, verifierHex: string) {
  const { ip, userAgent } = await getRequestContext();
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    throw new Error("Invalid credentials");
  }

  const isValid = await verify(user.loginVerifierHash, verifierHex);

  if (!isValid) {
    await recordAuditEvent({
      actorId: user.id,
      action: "LOGIN",
      ip,
      userAgent,
    });
    throw new Error("Invalid credentials");
  }

  await createSession(user.id);

  await recordAuditEvent({
    actorId: user.id,
    action: "LOGIN",
    ip,
    userAgent,
  });

  return {
    wrappedMasterKey: user.wrappedMasterKey,
    encryptedRsaPrivateKey: user.encryptedRsaPrivateKey,
  };
}

export async function register(
  email: string,
  verifierHex: string,
  kdfSalt: string,
  wrappedMasterKey: string,
  wrappedMasterKeyByRecovery: string,
  rsaPublicKeyJwk: string,
  encryptedRsaPrivateKey: string
) {
  const { ip, userAgent } = await getRequestContext();
  const exists = await prisma.user.findUnique({ where: { email } });
  if (exists) throw new Error("User already exists");

  const verifierHash = await hash(verifierHex);

  const user = await prisma.user.create({
    data: {
      email,
      loginVerifierHash: verifierHash,
      kdfSalt,
      wrappedMasterKey,
      wrappedMasterKeyByRecovery,
      rsaPublicKey: rsaPublicKeyJwk,
      encryptedRsaPrivateKey,
    },
  });

  await createSession(user.id);

  await recordAuditEvent({
    actorId: user.id,
    action: "SIGNUP",
    ip,
    userAgent,
  });
}

export async function logout() {
  await destroySession();
}

/**
 * Called by the vault layout on page refresh.
 * Returns the session user's email if a valid session cookie exists,
 * or null if the session has expired / doesn't exist.
 * Used to show the "re-unlock" overlay instead of redirecting to login.
 */
export async function getVaultUnlockData(): Promise<{ email: string } | null> {
  const { getSessionUser } = await import("@/lib/auth");
  const user = await getSessionUser();
  if (!user) return null;
  return { email: user.email };
}
