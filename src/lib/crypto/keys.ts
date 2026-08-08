import { bufferToBase64, base64ToBuffer, hexToBuffer, bufferToHex } from "./utils";

export async function deriveKek(passphrase: string, saltHex: string): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    enc.encode(passphrase),
    { name: "PBKDF2" },
    false,
    ["deriveKey"]
  );

  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: hexToBuffer(saltHex),
      iterations: 600000,
      hash: "SHA-256",
    },
    keyMaterial,
    { name: "AES-GCM", length: 256 },
    true, // KEK needs to be extractable to generate the login verifier hash
    ["wrapKey", "unwrapKey"]
  );
}

export async function deriveLoginVerifier(kek: CryptoKey): Promise<string> {
  const exported = await crypto.subtle.exportKey("raw", kek);
  const hash = await crypto.subtle.digest("SHA-256", exported);
  return bufferToHex(hash);
}

export async function generateMasterKey(): Promise<CryptoKey> {
  return crypto.subtle.generateKey(
    { name: "AES-GCM", length: 256 },
    true,
    ["encrypt", "decrypt", "wrapKey", "unwrapKey"]
  );
}

export async function generateDek(): Promise<CryptoKey> {
  return crypto.subtle.generateKey(
    { name: "AES-GCM", length: 256 },
    true,
    ["encrypt", "decrypt"]
  );
}

export async function wrapKey(keyToWrap: CryptoKey, wrappingKey: CryptoKey): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const wrapped = await crypto.subtle.wrapKey("raw", keyToWrap, wrappingKey, { name: "AES-GCM", iv });
  
  const combined = new Uint8Array(12 + wrapped.byteLength);
  combined.set(iv, 0);
  combined.set(new Uint8Array(wrapped), 12);
  
  return bufferToBase64(combined.buffer);
}

export async function unwrapKey(
  wrappedBase64: string,
  unwrappingKey: CryptoKey,
  keyUsages: KeyUsage[]
): Promise<CryptoKey> {
  const combined = new Uint8Array(base64ToBuffer(wrappedBase64));
  const iv = combined.slice(0, 12);
  const wrapped = combined.slice(12);

  return crypto.subtle.unwrapKey(
    "raw",
    wrapped,
    unwrappingKey,
    { name: "AES-GCM", iv },
    { name: "AES-GCM", length: 256 },
    true,
    keyUsages
  );
}

export async function wrapMasterKey(mk: CryptoKey, kek: CryptoKey): Promise<string> {
  return wrapKey(mk, kek);
}

export async function unwrapMasterKey(wrappedBase64: string, kek: CryptoKey): Promise<CryptoKey> {
  return unwrapKey(wrappedBase64, kek, ["encrypt", "decrypt", "wrapKey", "unwrapKey"]);
}

export async function wrapDek(dek: CryptoKey, mk: CryptoKey): Promise<string> {
  return wrapKey(dek, mk);
}

export async function unwrapDek(wrappedBase64: string, mk: CryptoKey): Promise<CryptoKey> {
  return unwrapKey(wrappedBase64, mk, ["encrypt", "decrypt"]);
}
