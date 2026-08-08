import { bufferToBase64, base64ToBuffer } from "./utils";

export async function generateRsaKeyPair(): Promise<CryptoKeyPair> {
  return crypto.subtle.generateKey(
    {
      name: "RSA-OAEP",
      modulusLength: 4096,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: "SHA-256",
    },
    true,
    ["encrypt", "decrypt"]
  );
}

export async function exportRsaPublicKey(key: CryptoKey): Promise<string> {
  const jwk = await crypto.subtle.exportKey("jwk", key);
  return JSON.stringify(jwk);
}

export async function importRsaPublicKey(jwkString: string): Promise<CryptoKey> {
  const jwk = JSON.parse(jwkString);
  return crypto.subtle.importKey(
    "jwk",
    jwk,
    {
      name: "RSA-OAEP",
      hash: "SHA-256",
    },
    true,
    ["encrypt"]
  );
}

export async function exportRsaPrivateKey(key: CryptoKey, mk: CryptoKey): Promise<string> {
  const exported = await crypto.subtle.exportKey("pkcs8", key);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  
  const wrapped = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    mk,
    exported
  );

  const combined = new Uint8Array(12 + wrapped.byteLength);
  combined.set(iv, 0);
  combined.set(new Uint8Array(wrapped), 12);
  
  return bufferToBase64(combined.buffer);
}

export async function importRsaPrivateKey(encryptedBase64: string, mk: CryptoKey): Promise<CryptoKey> {
  const combined = new Uint8Array(base64ToBuffer(encryptedBase64));
  const iv = combined.slice(0, 12);
  const ciphertext = combined.slice(12);

  const decrypted = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv },
    mk,
    ciphertext
  );

  return crypto.subtle.importKey(
    "pkcs8",
    decrypted,
    {
      name: "RSA-OAEP",
      hash: "SHA-256",
    },
    true,
    ["decrypt"]
  );
}

export async function wrapDekWithRsa(dek: CryptoKey, publicKey: CryptoKey): Promise<string> {
  const exportedDek = await crypto.subtle.exportKey("raw", dek);
  const encrypted = await crypto.subtle.encrypt(
    { name: "RSA-OAEP" },
    publicKey,
    exportedDek
  );
  return bufferToBase64(encrypted);
}

export async function unwrapDekWithRsa(wrappedBase64: string, privateKey: CryptoKey): Promise<CryptoKey> {
  const encrypted = base64ToBuffer(wrappedBase64);
  const decrypted = await crypto.subtle.decrypt(
    { name: "RSA-OAEP" },
    privateKey,
    encrypted
  );
  return crypto.subtle.importKey(
    "raw",
    decrypted,
    { name: "AES-GCM", length: 256 },
    true,
    ["encrypt", "decrypt"]
  );
}
