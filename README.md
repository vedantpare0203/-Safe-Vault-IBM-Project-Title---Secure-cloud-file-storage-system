# 🔐 Secure Vault — Encrypted Cloud File Storage System

> **CS Project Demo | Problem Statement: Encrypted Cloud File Storage System (Security)**  
> *Addressing real data privacy concerns in healthcare and legal industries.*

---

## 📌 Problem Statement

Traditional cloud storage (Google Drive, Dropbox) stores files in **plaintext on the server**. If the server is hacked, all data is exposed. In industries like **healthcare** (patient records) and **legal** (case files, contracts), this is a critical risk.

**Secure Vault** solves this by encrypting every file **inside the user's browser** before it ever reaches the server. The server stores only scrambled ciphertext — even a complete database breach reveals nothing.

---

## 🏗️ Architecture Overview

```
User Browser                          Server / Cloud
─────────────────────────────────     ─────────────────────────────
Passphrase (never leaves browser)
    │
    ▼ PBKDF2 · 600,000 rounds
  KEK (Key Encryption Key)
    │
    ▼ AES-256-GCM wrap
  Master Key (MK)  ◄─ stored as wrapped blob in PostgreSQL
    │
    ▼ AES-256-GCM wrap (per file)
  DEK (Data Encryption Key) ◄─ stored as wrapped blob in PostgreSQL
    │
    ▼ AES-256-GCM encrypt (chunked 4 MiB)
  Ciphertext ──────────────────────► MinIO / AWS S3 bucket
                                      (only scrambled bytes here)
```

---

## ✨ Features

| Feature | Description |
|---------|-------------|
| **Client-side AES-256-GCM encryption** | File encrypted in browser before upload |
| **Zero-knowledge server** | Server never sees passphrase, keys, or plaintext |
| **3-layer key hierarchy** | Passphrase → KEK → Master Key → per-file DEK |
| **Chunked encryption** | 4 MiB chunks with individual IVs — supports large files |
| **Tamper detection** | AES-GCM auth tags + SHA-256 content hash |
| **Secure file sharing** | RSA-2048 public-key wrapped DEKs for sharing between users |
| **Full audit log** | Every upload, download, share, delete is logged with IP + User-Agent |
| **MinIO / AWS S3 storage** | S3-compatible object storage (MinIO locally, real AWS S3 in production) |
| **Argon2id password hashing** | Server stores Argon2id hash of login verifier — not the password |
| **Encrypted filenames** | Even the file name is encrypted — server sees only opaque IDs |
| **Recovery code** | Master key wrapped with recovery code for account recovery |

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|------------|
| **Frontend** | Next.js 16, React 19, TailwindCSS 4 |
| **Encryption** | Web Crypto API (AES-256-GCM, PBKDF2, RSA-OAEP) — runs in browser |
| **Auth** | Argon2id (server-side hash), HttpOnly session cookies |
| **Database** | PostgreSQL 17 via Prisma ORM |
| **Object Storage** | MinIO (local dev) / AWS S3 (production) |
| **Backend** | Next.js Server Actions |

---

## 🚀 Running Locally

### Prerequisites
- Node.js 18+
- Docker Desktop

### Steps

```bash
# 1. Start PostgreSQL + MinIO
docker compose up -d

# 2. Install dependencies
npm install

# 3. Run database migrations
npx prisma migrate deploy

# 4. Start the dev server
npm run dev
```

Open **http://localhost:3001**

**MinIO Console** (view raw encrypted files): http://localhost:9001  
Username: `minioadmin` | Password: `minioadmin`

---

## 🔒 Security Design Decisions

### Why client-side encryption?
The server is an untrusted party. By encrypting in the browser with Web Crypto API (hardware-accelerated, audited browser implementation), we guarantee the server never touches plaintext — even during transmission.

### Why 3 layers of keys?
- **KEK** is derived from the passphrase. Changing password only re-wraps the Master Key — no file re-encryption needed.
- **Master Key** wraps all per-file DEKs. Compromise of one file's DEK doesn't affect others.
- **DEK per file** — each file has a unique random key. Files cannot be cross-decrypted.

### Why chunked encryption?
Files are split into 4 MiB chunks. Each chunk has its own random IV and includes the file ID + chunk index as Additional Authenticated Data (AAD). This prevents chunk reordering and cross-file attacks.

### What does the server actually store?
- ✅ Argon2id hash of a **login verifier** (derived from passphrase — not the passphrase itself)
- ✅ **Wrapped** (encrypted) Master Key blob
- ✅ **Wrapped** (encrypted) per-file DEK blobs
- ✅ **Encrypted** filename metadata
- ✅ Opaque UUID as S3 storage key
- ❌ Never: your passphrase, raw keys, or plaintext file content

---

## 📂 Project Structure

```
secure-vault/
├── src/
│   ├── app/
│   │   ├── (auth)/          # Login & Signup pages
│   │   ├── (vault)/
│   │   │   ├── files/       # Main file vault dashboard
│   │   │   ├── shared/      # Files shared with you
│   │   │   ├── audit/       # Audit log (chain of custody)
│   │   │   ├── security/    # Security explainer + live data inspector
│   │   │   └── trash/       # Soft-deleted files
│   │   └── actions/         # Next.js Server Actions (auth, storage, sharing)
│   └── lib/
│       ├── crypto/          # Web Crypto API wrappers (runs in browser)
│       │   ├── file.ts      # AES-256-GCM chunked encrypt/decrypt
│       │   ├── keys.ts      # Key derivation, wrapping, unwrapping
│       │   ├── rsa.ts       # RSA-OAEP for file sharing
│       │   └── metadata.ts  # Encrypted filename handling
│       ├── auth.ts          # Session management
│       ├── audit.ts         # Audit log helper
│       └── db.ts            # Prisma client
├── prisma/
│   ├── schema.prisma        # Database schema (7 models)
│   └── migrations/          # SQL migration history
└── docker-compose.yml       # PostgreSQL + MinIO for local dev
```

---

## 🎯 Demo Flow (Quick Reference)

1. **Home page** → Show the landing page explaining zero-knowledge storage
2. **Sign up** → Create an account (passphrase never leaves browser)
3. **Upload a file** → Watch it encrypt client-side ("Encrypting..." spinner)
4. **Security tab** → Show "What the server sees" — encrypted garbage vs. real filename
5. **Inspect Server Data** button on a file → Side-by-side: browser sees real name, server sees ciphertext
6. **Audit Log** → Show every action logged with real IP + browser info
7. **MinIO Console** → http://localhost:9001 — show the raw encrypted file blob in S3 (can't be read)

---

## 📋 Database Schema (Key Models)

| Model | Purpose |
|-------|---------|
| `User` | Email + Argon2id verifier hash + wrapped Master Key |
| `Session` | HttpOnly session tokens (24hr expiry) |
| `FileObject` | Encrypted metadata + S3 storage key + content hash |
| `FileKey` | Per-user wrapped DEK (one row per file per user with access) |
| `Share` | File shares with VIEW/DOWNLOAD permission levels |
| `AuditEvent` | Immutable log of all actions |
| `Folder` | Encrypted folder names for organization |
