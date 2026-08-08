# Secure Vault Cryptographic Architecture

## Key Hierarchy

1. **Passphrase:** Known only to the user, never sent to the server.
2. **Key Encryption Key (KEK):** Derived from the passphrase and a random server-stored salt using `PBKDF2-SHA-256` with 600,000 iterations.
3. **Master Key (MK):** An AES-256-GCM key unique to each user. It is wrapped by the KEK and stored in the database. The MK is unwrapped in the browser when the user logs in.
4. **Data Encryption Key (DEK):** An AES-256-GCM key unique to each file or folder. It is wrapped by the MK and stored in the database.
5. **RSA Key Pair:** Used for sharing files. The public key is available to anyone. The private key is wrapped by the MK. When a file is shared, the DEK is wrapped with the recipient's RSA public key.

## Container Formats

### File Storage Format
Files are encrypted in 4 MiB chunks to allow streaming uploads/downloads without buffering the whole file in RAM.

**Format Spec (`SV01`):**
- `Magic Bytes`: 4 bytes (`SV01`)
- `Chunk Count`: 4 bytes (`UInt32LE`)
- `IV Table`: 12 bytes per chunk
- `Ciphertexts`: Encrypted chunks (Plaintext size + 16 bytes auth tag).

**Integrity Checks:**
- Each chunk uses `AES-256-GCM`.
- The Additional Authenticated Data (AAD) for each chunk is: `fileId` (UUID string bytes) + `chunk_index` (UInt32LE).
- This prevents chunk swapping, truncation attacks, and cross-file ciphertext replacement.
