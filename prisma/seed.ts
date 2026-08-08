/**
 * Seed script — creates two demo users with pre-generated key material.
 *
 * These are NOT real cryptographic keys — they are plausible-looking Base64
 * blobs that let us verify the schema and the UI without running the browser
 * crypto. Real key generation happens client-side at signup.
 *
 * Run: npx prisma db seed
 */

import { PrismaClient } from "../src/generated/prisma/client";
import { hash } from "@node-rs/argon2";
import { randomBytes, randomUUID } from "crypto";
import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import "dotenv/config";

const connectionString = process.env.DATABASE_URL;
const pool = new Pool({ connectionString });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

function randomBase64(bytes: number): string {
  return randomBytes(bytes).toString("base64");
}

async function main() {
  console.log("🌱 Seeding database...\n");

  // --- User A: alice@securevault.dev ---
  const aliceSalt = randomBytes(16).toString("hex");
  // Simulate a login verifier (in production this is derived client-side)
  const aliceVerifier = randomBase64(32);
  const aliceVerifierHash = await hash(aliceVerifier);

  const alice = await prisma.user.upsert({
    where: { email: "alice@securevault.dev" },
    update: {},
    create: {
      email: "alice@securevault.dev",
      loginVerifierHash: aliceVerifierHash,
      kdfSalt: aliceSalt,
      wrappedMasterKey: randomBase64(60), // IV(12) + wrapped AES key
      wrappedMasterKeyByRecovery: randomBase64(60),
      rsaPublicKey: JSON.stringify({
        kty: "RSA",
        alg: "RSA-OAEP-256",
        n: randomBase64(512),
        e: "AQAB",
      }),
      encryptedRsaPrivateKey: randomBase64(2048),
    },
  });

  console.log(`  ✔ User A: ${alice.email} (${alice.id})`);

  // --- User B: bob@securevault.dev ---
  const bobSalt = randomBytes(16).toString("hex");
  const bobVerifier = randomBase64(32);
  const bobVerifierHash = await hash(bobVerifier);

  const bob = await prisma.user.upsert({
    where: { email: "bob@securevault.dev" },
    update: {},
    create: {
      email: "bob@securevault.dev",
      loginVerifierHash: bobVerifierHash,
      kdfSalt: bobSalt,
      wrappedMasterKey: randomBase64(60),
      wrappedMasterKeyByRecovery: randomBase64(60),
      rsaPublicKey: JSON.stringify({
        kty: "RSA",
        alg: "RSA-OAEP-256",
        n: randomBase64(512),
        e: "AQAB",
      }),
      encryptedRsaPrivateKey: randomBase64(2048),
    },
  });

  console.log(`  ✔ User B: ${bob.email} (${bob.id})`);

  // --- A sample folder for Alice ---
  const folder = await prisma.folder.create({
    data: {
      ownerId: alice.id,
      encryptedName: randomBase64(32), // encrypted "Documents"
    },
  });

  console.log(`  ✔ Folder: ${folder.id} (encrypted name for Alice)`);

  // --- A sample audit event ---
  await prisma.auditEvent.create({
    data: {
      actorId: alice.id,
      action: "SIGNUP",
      ip: "127.0.0.1",
      userAgent: "seed-script",
    },
  });

  console.log("  ✔ Sample audit event created");

  console.log("\n✅ Seed complete.\n");
  console.log("Demo credentials (login verifiers are random — use the");
  console.log("browser signup flow for real key generation):");
  console.log(`  Alice: alice@securevault.dev`);
  console.log(`  Bob:   bob@securevault.dev`);
}

main()
  .catch((e) => {
    console.error("❌ Seed failed:", e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
