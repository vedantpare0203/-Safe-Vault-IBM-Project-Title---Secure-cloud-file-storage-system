"use client";

import {
  Shield,
  Lock,
  Key,
  Server,
  Eye,
  FileWarning,
  Database,
  ArrowRight,
  Loader2,
} from "lucide-react";
import { useEffect, useState } from "react";
import { getFiles } from "@/app/actions/storage";
import { useAuth } from "@/components/providers/AuthProvider";
import { unwrapDek } from "@/lib/crypto/keys";
import { decryptMetadata } from "@/lib/crypto/metadata";

export default function SecurityPage() {
  const { masterKey } = useAuth();
  const [files, setFiles] = useState<any[]>([]);
  const [selected, setSelected] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!masterKey) return;
    getFiles()
      .then(async (dbFiles) => {
        const decrypted = await Promise.all(
          dbFiles.map(async (f) => {
            if (!f.fileKeys[0]) return null;
            try {
              const dek = await unwrapDek(f.fileKeys[0].wrappedDek, masterKey!);
              const name = await decryptMetadata(f.encryptedMetadata, dek, f.id);
              return { ...f, name, dek };
            } catch {
              return null;
            }
          })
        );
        const valid = decrypted.filter(Boolean);
        setFiles(valid);
        if (valid.length > 0) setSelected(valid[0]);
      })
      .finally(() => setLoading(false));
  }, [masterKey]);

  return (
    <div className="space-y-8 max-w-4xl">
      <div>
        <h1 className="font-display text-2xl font-bold text-ink">Security</h1>
        <p className="mt-1 text-sm text-steel">
          How Secure Vault protects your data. No trust required in the server or
          storage provider.
        </p>
      </div>

      {/* Key Hierarchy Diagram */}
      <div className="border border-border rounded-lg bg-surface overflow-hidden">
        <div className="px-6 py-4 border-b border-border">
          <h2 className="font-display text-lg font-semibold text-ink flex items-center gap-2">
            <Key className="h-5 w-5 text-sealed" />
            Encryption Key Hierarchy
          </h2>
          <p className="mt-1 text-xs text-steel">
            3-layer envelope encryption. Losing the server doesn&apos;t expose your files.
          </p>
        </div>
        <div className="p-6">
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <KeyBox color="sealed" label="Passphrase" sub="Never leaves browser" />
            <ArrowRight className="h-4 w-4 text-steel flex-shrink-0" />
            <KeyBox color="sealed" label="KEK" sub="PBKDF2 · 600K rounds · SHA-256" />
            <ArrowRight className="h-4 w-4 text-steel flex-shrink-0" />
            <KeyBox color="sealed" label="Master Key (MK)" sub="AES-256-GCM · Wrapped by KEK" />
            <ArrowRight className="h-4 w-4 text-steel flex-shrink-0" />
            <KeyBox color="breach" label="Per-file DEK" sub="AES-256-GCM · Wrapped by MK" />
            <ArrowRight className="h-4 w-4 text-steel flex-shrink-0" />
            <KeyBox color="breach" label="Ciphertext in MinIO/S3" sub="Only this reaches the server" />
          </div>
          <p className="mt-4 text-xs text-steel bg-page border border-border rounded-md px-4 py-3">
            <strong className="text-ink">Why 3 layers?</strong> — If you change your password, only the Master Key wrapper is re-encrypted. Your files don&apos;t need to be re-uploaded. Each file gets its own unique DEK so a compromise of one file doesn&apos;t affect others.
          </p>
        </div>
      </div>

      {/* Feature Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <InfoCard
          icon={<Lock className="h-5 w-5" />}
          title="Client-side encryption"
          description="All files are encrypted in your browser using AES-256-GCM with unique per-file keys before they reach the server. The server only stores ciphertext."
        />
        <InfoCard
          icon={<Key className="h-5 w-5" />}
          title="Key hierarchy"
          description="Passphrase → KEK (PBKDF2, 600K iterations) → Master Key (AES-GCM wrap) → Per-file DEK. Password changes re-wrap the master key without re-encrypting files."
        />
        <InfoCard
          icon={<Server className="h-5 w-5" />}
          title="Zero-knowledge server"
          description="The server never receives your passphrase, derived keys, or plaintext. It stores only encrypted blobs, wrapped keys, and opaque IDs."
        />
        <InfoCard
          icon={<Eye className="h-5 w-5" />}
          title="What the server sees"
          description="Ciphertext bytes, encrypted metadata, wrapped DEKs, your public RSA key, timestamps, and ciphertext sizes. Nothing else."
        />
        <InfoCard
          icon={<Shield className="h-5 w-5" />}
          title="Tamper detection"
          description="AES-GCM authentication tags verify every chunk. Additional authenticated data (AAD) includes the file UUID and chunk index, preventing reorder or cross-file attacks."
        />
        <InfoCard
          icon={<FileWarning className="h-5 w-5" />}
          title="Honest limitations"
          description="The server can serve poisoned JavaScript. Revocation does not undo prior access. Ciphertext size and access times leak metadata. No post-quantum protection."
        />
      </div>

      {/* LIVE: What the server sees panel */}
      <div className="border border-border rounded-lg bg-surface overflow-hidden">
        <div className="px-6 py-4 border-b border-border flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold text-ink flex items-center gap-2">
              <Database className="h-5 w-5 text-breach" />
              What the server sees — Live Data
            </h2>
            <p className="mt-1 text-xs text-steel">
              Real values from the database. This is what an attacker would find if they breached the server.
            </p>
          </div>
          {files.length > 1 && (
            <select
              className="text-xs border border-border rounded-md px-2 py-1 bg-page text-ink"
              onChange={(e) => setSelected(files[parseInt(e.target.value)])}
            >
              {files.map((f, i) => (
                <option key={f.id} value={i}>{f.name}</option>
              ))}
            </select>
          )}
        </div>

        <div className="p-6">
          {loading ? (
            <div className="flex justify-center py-10">
              <Loader2 className="h-6 w-6 animate-spin text-sealed" />
            </div>
          ) : files.length === 0 ? (
            <div className="text-center py-10 text-sm text-steel">
              <Database className="h-8 w-8 text-steel/30 mx-auto mb-3" />
              Upload a file first, then come back here to see exactly what the server stores.<br />
              <span className="text-xs">Every value shown is real — not a demonstration.</span>
            </div>
          ) : selected ? (
            <div className="space-y-4">
              {/* Side by side comparison */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Browser knows */}
                <div className="space-y-3">
                  <p className="text-xs font-semibold text-sealed uppercase tracking-wider flex items-center gap-1">
                    <Lock className="h-3 w-3" /> Your browser knows
                  </p>
                  <DataRow label="Real filename" value={selected.name} good />
                  <DataRow label="File size (plaintext)" value={`${(Number(selected.ciphertextSize) / 1024).toFixed(1)} KB`} good />
                </div>

                {/* Server sees */}
                <div className="space-y-3">
                  <p className="text-xs font-semibold text-breach uppercase tracking-wider flex items-center gap-1">
                    <Server className="h-3 w-3" /> Database stores (attacker sees)
                  </p>
                  <DataRow label="Encrypted filename" value={selected.encryptedMetadata} bad truncate />
                  <DataRow label="S3 storage key (opaque ID)" value={selected.storageKey} bad />
                </div>
              </div>

              {/* Wrapped DEK row */}
              <div className="border border-border rounded-md p-4 space-y-2 bg-page">
                <p className="text-xs font-semibold text-breach uppercase tracking-wider flex items-center gap-1">
                  <Key className="h-3 w-3" /> Wrapped DEK stored in database
                </p>
                <p className="text-xs text-steel mb-1">The encryption key for this file — wrapped (encrypted) by your Master Key. Useless without your passphrase.</p>
                <code className="block text-[10px] font-mono break-all text-ink bg-surface border border-border rounded px-3 py-2 leading-relaxed">
                  {selected.fileKeys?.[0]?.wrappedDek ?? "—"}
                </code>
              </div>

              {/* Content hash row */}
              <div className="border border-border rounded-md p-4 bg-page">
                <p className="text-xs font-semibold text-steel uppercase tracking-wider mb-1">SHA-256 content hash (integrity check)</p>
                <code className="block text-[10px] font-mono break-all text-ink">{selected.contentHash}</code>
              </div>

              <p className="text-xs text-steel bg-sealed/5 border border-sealed/20 rounded-md px-4 py-3 leading-relaxed">
                <strong className="text-ink">Demo talking point:</strong> Even if someone hacks the MinIO bucket and the PostgreSQL database together, they only see scrambled bytes. Without your passphrase (which never leaves your browser), the data is computationally impossible to decrypt.
              </p>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function KeyBox({ label, sub, color }: { label: string; sub: string; color: "sealed" | "breach" }) {
  return (
    <div className={`border rounded-md px-3 py-2 text-center min-w-[120px] ${color === "sealed" ? "border-sealed/40 bg-sealed/5" : "border-breach/40 bg-breach/5"}`}>
      <p className={`font-semibold text-xs ${color === "sealed" ? "text-sealed" : "text-breach"}`}>{label}</p>
      <p className="text-[10px] text-steel mt-0.5">{sub}</p>
    </div>
  );
}

function InfoCard({ icon, title, description }: { icon: React.ReactNode; title: string; description: string }) {
  return (
    <div className="border border-border rounded-lg bg-surface p-5 space-y-3">
      <div className="inline-flex items-center justify-center h-9 w-9 rounded-md bg-sealed/10 text-sealed">
        {icon}
      </div>
      <h3 className="font-display text-sm font-semibold text-ink">{title}</h3>
      <p className="text-sm text-steel leading-relaxed">{description}</p>
    </div>
  );
}

function DataRow({ label, value, good, bad, truncate }: { label: string; value: string; good?: boolean; bad?: boolean; truncate?: boolean }) {
  return (
    <div className={`border rounded-md p-3 relative overflow-hidden ${bad ? "border-breach/30 bg-breach/5" : "border-sealed/30 bg-sealed/5"}`}>
      {bad && (
        <span className="absolute top-0 right-0 bg-breach text-white text-[9px] px-2 py-0.5 rounded-bl font-sans uppercase tracking-wide">
          Encrypted
        </span>
      )}
      {good && (
        <span className="absolute top-0 right-0 bg-sealed text-white text-[9px] px-2 py-0.5 rounded-bl font-sans uppercase tracking-wide">
          Plaintext
        </span>
      )}
      <p className="text-[10px] text-steel uppercase tracking-wider mb-1 font-sans">{label}</p>
      <p className={`text-xs font-mono break-all ${truncate ? "line-clamp-2" : ""} ${bad ? "text-breach" : "text-ink"}`}>
        {value}
      </p>
    </div>
  );
}
