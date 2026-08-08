import { bufferToBase64, base64ToBuffer } from "./utils";

export async function encryptMetadata(
  metadata: string,
  dek: CryptoKey,
  fileId: string
): Promise<string> {
  const enc = new TextEncoder();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const aad = enc.encode(fileId);

  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: aad },
    dek,
    enc.encode(metadata)
  );

  const combined = new Uint8Array(12 + ciphertext.byteLength);
  combined.set(iv, 0);
  combined.set(new Uint8Array(ciphertext), 12);

  return bufferToBase64(combined.buffer);
}

export async function decryptMetadata(
  encryptedBase64: string,
  dek: CryptoKey,
  fileId: string
): Promise<string> {
  const enc = new TextEncoder();
  const combined = new Uint8Array(base64ToBuffer(encryptedBase64));
  const iv = combined.slice(0, 12);
  const ciphertext = combined.slice(12);
  const aad = enc.encode(fileId);

  const decrypted = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv, additionalData: aad },
    dek,
    ciphertext
  );

  const dec = new TextDecoder();
  return dec.decode(decrypted);
}
