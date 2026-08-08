export const CHUNK_SIZE = 4 * 1024 * 1024; // 4 MiB

/**
 * Encrypts a file in memory using chunked AES-256-GCM.
 * This is used directly for smaller files or tests.
 * The production pipeline uses a Web Worker to stream this same format.
 */
export async function encryptFile(
  fileData: ArrayBuffer,
  dek: CryptoKey,
  fileId: string
): Promise<ArrayBuffer> {
  const enc = new TextEncoder();
  const aadBase = enc.encode(fileId);

  const chunkCount = Math.ceil(fileData.byteLength / CHUNK_SIZE) || 1; // At least 1 chunk
  const ivTable = new Uint8Array(chunkCount * 12);
  const ciphertexts: ArrayBuffer[] = [];
  
  let totalCiphertextSize = 0;

  for (let i = 0; i < chunkCount; i++) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    ivTable.set(iv, i * 12);

    const start = i * CHUNK_SIZE;
    const end = Math.min(start + CHUNK_SIZE, fileData.byteLength);
    const chunk = fileData.slice(start, end);

    // AAD is fileId + chunk index (UInt32LE)
    const indexBuf = new Uint8Array(4);
    new DataView(indexBuf.buffer).setUint32(0, i, true);
    const aad = new Uint8Array(aadBase.length + 4);
    aad.set(aadBase, 0);
    aad.set(indexBuf, aadBase.length);

    const ciphertext = await crypto.subtle.encrypt(
      { name: "AES-GCM", iv, additionalData: aad },
      dek,
      chunk
    );
    
    ciphertexts.push(ciphertext);
    totalCiphertextSize += ciphertext.byteLength;
  }

  // Header size: 4 (magic) + 4 (chunkCount) + ivTable size
  const headerSize = 4 + 4 + ivTable.byteLength;
  const result = new Uint8Array(headerSize + totalCiphertextSize);
  
  // SV01
  result.set(enc.encode("SV01"), 0);
  
  // chunkCount
  new DataView(result.buffer).setUint32(4, chunkCount, true);
  
  // ivTable
  result.set(ivTable, 8);

  // ciphertexts
  let offset = headerSize;
  for (const ct of ciphertexts) {
    result.set(new Uint8Array(ct), offset);
    offset += ct.byteLength;
  }

  return result.buffer;
}

/**
 * Decrypts a chunked file container format.
 */
export async function decryptFile(
  encryptedData: ArrayBuffer,
  dek: CryptoKey,
  fileId: string
): Promise<ArrayBuffer> {
  const enc = new TextEncoder();
  const aadBase = enc.encode(fileId);

  const data = new Uint8Array(encryptedData);
  const view = new DataView(encryptedData);

  const magic = new TextDecoder().decode(data.slice(0, 4));
  if (magic !== "SV01") throw new Error("Invalid magic bytes: " + magic);

  const chunkCount = view.getUint32(4, true);
  const ivTableOffset = 8;
  const ivTableSize = chunkCount * 12;
  const ciphertextsOffset = ivTableOffset + ivTableSize;

  const plaintexts: ArrayBuffer[] = [];
  let totalPlaintextSize = 0;

  let ctOffset = ciphertextsOffset;
  for (let i = 0; i < chunkCount; i++) {
    const iv = data.slice(ivTableOffset + i * 12, ivTableOffset + (i + 1) * 12);
    
    let ctSize = CHUNK_SIZE + 16;
    if (i === chunkCount - 1) {
      ctSize = data.byteLength - ctOffset;
    }
    
    const ctChunk = data.slice(ctOffset, ctOffset + ctSize);
    ctOffset += ctSize;

    const indexBuf = new Uint8Array(4);
    new DataView(indexBuf.buffer).setUint32(0, i, true);
    const aad = new Uint8Array(aadBase.length + 4);
    aad.set(aadBase, 0);
    aad.set(indexBuf, aadBase.length);

    try {
      const plaintext = await crypto.subtle.decrypt(
        { name: "AES-GCM", iv, additionalData: aad },
        dek,
        ctChunk
      );
      plaintexts.push(plaintext);
      totalPlaintextSize += plaintext.byteLength;
    } catch (e) {
      throw new Error(`Integrity check failed at chunk ${i}`);
    }
  }

  const result = new Uint8Array(totalPlaintextSize);
  let offset = 0;
  for (const pt of plaintexts) {
    result.set(new Uint8Array(pt), offset);
    offset += pt.byteLength;
  }

  return result.buffer;
}
