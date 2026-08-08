import { describe, it, expect } from "vitest";
import {
  deriveKek,
  generateMasterKey,
  generateDek,
  wrapMasterKey,
  unwrapMasterKey,
  wrapDek,
  unwrapDek,
} from "../../src/lib/crypto/keys";
import {
  generateRsaKeyPair,
  exportRsaPublicKey,
  exportRsaPrivateKey,
  importRsaPublicKey,
  importRsaPrivateKey,
  wrapDekWithRsa,
  unwrapDekWithRsa,
} from "../../src/lib/crypto/rsa";
import { encryptFile, decryptFile } from "../../src/lib/crypto/file";

describe("Crypto Core", () => {
  it("wraps and unwraps Master Key with KEK", async () => {
    const salt = "a1b2c3d4e5f6";
    const kek = await deriveKek("correct-horse-battery-staple", salt);
    const mk = await generateMasterKey();

    const wrappedMk = await wrapMasterKey(mk, kek);
    const unwrappedMk = await unwrapMasterKey(wrappedMk, kek);

    // Verify it works by wrapping a DEK
    const dek = await generateDek();
    const wrappedDek = await wrapDek(dek, unwrappedMk);
    expect(wrappedDek).toBeTypeOf("string");
  });

  it("fails to unwrap Master Key with wrong KEK", async () => {
    const kek1 = await deriveKek("password123", "salt");
    const kek2 = await deriveKek("wrongpassword", "salt");
    
    const mk = await generateMasterKey();
    const wrappedMk = await wrapMasterKey(mk, kek1);

    await expect(unwrapMasterKey(wrappedMk, kek2)).rejects.toThrow();
  });

  it("RSA wraps and unwraps DEK", async () => {
    const mk = await generateMasterKey();
    const keypair = await generateRsaKeyPair();
    
    // export and wrap private key
    const pubJwk = await exportRsaPublicKey(keypair.publicKey);
    const privEnc = await exportRsaPrivateKey(keypair.privateKey, mk);

    const importedPub = await importRsaPublicKey(pubJwk);
    const importedPriv = await importRsaPrivateKey(privEnc, mk);

    const dek = await generateDek();
    const wrappedDek = await wrapDekWithRsa(dek, importedPub);
    
    const unwrappedDek = await unwrapDekWithRsa(wrappedDek, importedPriv);

    // Ensure we can use unwrapped DEK
    const fileData = new TextEncoder().encode("secret message").buffer;
    const ciphertext = await encryptFile(fileData, unwrappedDek, "file-123");
    const plaintext = await decryptFile(ciphertext, dek, "file-123");
    
    expect(new TextDecoder().decode(plaintext)).toBe("secret message");
  });

  it("encrypts and decrypts files with chunking", async () => {
    const dek = await generateDek();
    const fileId = "uuid-1234-5678";
    
    const fileData = new Uint8Array(9 * 1024 * 1024); // 9 MB (3 chunks)
    for (let i = 0; i < fileData.length; i++) {
      fileData[i] = i % 256;
    }

    const ciphertext = await encryptFile(fileData.buffer, dek, fileId);
    
    const plaintext = await decryptFile(ciphertext, dek, fileId);
    const resultArr = new Uint8Array(plaintext);

    expect(resultArr.length).toBe(fileData.length);
    expect(resultArr[0]).toBe(fileData[0]);
    expect(resultArr[1000000]).toBe(fileData[1000000]);
  });

  it("fails decryption if AAD (fileId) is swapped", async () => {
    const dek = await generateDek();
    const fileId = "uuid-1234-5678";
    const fakeFileId = "uuid-9999-9999";
    
    const fileData = new TextEncoder().encode("secret message").buffer;
    const ciphertext = await encryptFile(fileData, dek, fileId);

    await expect(decryptFile(ciphertext, dek, fakeFileId)).rejects.toThrow(/Integrity check failed/);
  });

  it("fails decryption if ciphertext byte is flipped", async () => {
    const dek = await generateDek();
    const fileId = "uuid-1234-5678";
    
    const fileData = new TextEncoder().encode("secret message").buffer;
    const ciphertext = await encryptFile(fileData, dek, fileId);

    // flip a byte in ciphertext (which is at the end)
    const manipulated = new Uint8Array(ciphertext.slice(0));
    manipulated[manipulated.length - 1] ^= 0x01; // flip last byte of MAC

    await expect(decryptFile(manipulated.buffer, dek, fileId)).rejects.toThrow(/Integrity check failed/);
  });
});
