"use client";
import { useState } from "react";
import { SearchCode, Shield, Server, FileLock2, X, Key, Hash } from "lucide-react";

export function ShowcaseDialog({ file }: { file: any }) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <button
        onClick={() => setIsOpen(true)}
        className="p-2 text-steel hover:text-ink transition-colors inline-flex items-center gap-2 border border-border rounded-md text-xs font-medium bg-surface hover:bg-accent"
        title="Showcase Mode: View Server Data"
      >
        <SearchCode className="h-4 w-4" />
        Inspect Server Data
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 animate-in fade-in duration-200">
          <div className="bg-surface border border-border rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 relative">
            <button
              onClick={() => setIsOpen(false)}
              className="absolute top-4 right-4 text-steel hover:text-ink"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="flex items-center gap-3 mb-6 border-b border-border pb-4">
              <div className="p-2 bg-sealed/10 rounded-lg">
                <Shield className="h-6 w-6 text-sealed" />
              </div>
              <div>
                <h3 className="font-display text-xl font-bold text-ink">
                  Zero-Knowledge Proof
                </h3>
                <p className="text-sm text-steel">
                  Real data from the database & S3. This is what an attacker would find.
                </p>
              </div>
            </div>

            {/* Filename comparison */}
            <div className="grid grid-cols-2 gap-4 mb-4">
              {/* Client Side */}
              <div className="space-y-3">
                <h4 className="font-semibold text-sealed flex items-center gap-2 text-xs uppercase tracking-wider">
                  <FileLock2 className="h-3.5 w-3.5" />
                  Your browser sees
                </h4>
                <div className="bg-sealed/5 border border-sealed/30 rounded-md p-3 relative overflow-hidden">
                  <span className="absolute top-0 right-0 bg-sealed text-white text-[9px] px-2 py-0.5 rounded-bl font-sans uppercase">Plaintext</span>
                  <span className="text-[10px] text-steel uppercase tracking-wider block mb-1">Real filename</span>
                  <span className="text-sm font-mono text-ink break-all">{file.name}</span>
                </div>
                <div className="bg-sealed/5 border border-sealed/30 rounded-md p-3 relative overflow-hidden">
                  <span className="absolute top-0 right-0 bg-sealed text-white text-[9px] px-2 py-0.5 rounded-bl font-sans uppercase">Readable</span>
                  <span className="text-[10px] text-steel uppercase tracking-wider block mb-1">File size</span>
                  <span className="text-sm font-mono text-ink">
                    {(Number(file.ciphertextSize) / 1024).toFixed(1)} KB
                  </span>
                </div>
              </div>

              {/* Server Side */}
              <div className="space-y-3">
                <h4 className="font-semibold text-breach flex items-center gap-2 text-xs uppercase tracking-wider">
                  <Server className="h-3.5 w-3.5" />
                  Database / S3 stores
                </h4>
                <div className="bg-breach/5 border border-breach/20 rounded-md p-3 relative overflow-hidden">
                  <div className="absolute top-0 right-0 bg-breach text-white text-[9px] px-2 py-0.5 rounded-bl font-sans uppercase">Encrypted</div>
                  <span className="text-[10px] text-steel uppercase tracking-wider block mb-1">Encrypted filename (DB)</span>
                  <span className="text-[10px] font-mono text-breach break-all line-clamp-3">
                    {file.encryptedMetadata}
                  </span>
                </div>
                <div className="bg-breach/5 border border-breach/20 rounded-md p-3 relative overflow-hidden">
                  <div className="absolute top-0 right-0 bg-breach text-white text-[9px] px-2 py-0.5 rounded-bl font-sans uppercase">Opaque ID</div>
                  <span className="text-[10px] text-steel uppercase tracking-wider block mb-1">S3 storage key</span>
                  <span className="text-[10px] font-mono text-ink break-all">
                    {file.storageKey || file.id}
                  </span>
                </div>
              </div>
            </div>

            {/* Wrapped DEK */}
            <div className="mb-4 border border-breach/20 rounded-md p-4 bg-breach/5">
              <div className="flex items-center gap-2 mb-2">
                <Key className="h-4 w-4 text-breach" />
                <span className="text-xs font-semibold text-breach uppercase tracking-wider">Wrapped DEK stored in database</span>
              </div>
              <p className="text-[10px] text-steel mb-2">
                The file's encryption key — itself encrypted with your Master Key. Without your passphrase, this is useless.
              </p>
              <code className="block text-[10px] font-mono break-all text-ink bg-page border border-border rounded px-3 py-2 leading-relaxed">
                {file.fileKeys?.[0]?.wrappedDek ?? "—"}
              </code>
            </div>

            {/* Content Hash */}
            <div className="mb-4 border border-border rounded-md p-4 bg-page">
              <div className="flex items-center gap-2 mb-2">
                <Hash className="h-4 w-4 text-steel" />
                <span className="text-xs font-semibold text-steel uppercase tracking-wider">SHA-256 Content Hash (tamper detection)</span>
              </div>
              <code className="block text-[10px] font-mono break-all text-ink">
                {file.contentHash}
              </code>
            </div>

            {/* Summary */}
            <div className="mt-2 pt-4 border-t border-border">
              <p className="text-sm text-steel leading-relaxed">
                <strong className="text-ink">Key point for demo:</strong> Even with complete access to both the PostgreSQL database AND the MinIO S3 bucket, an attacker only sees encrypted garbage.{" "}
                <strong className="text-ink">The decryption key never left your browser</strong> — it was derived locally from your passphrase and stored only in browser memory.
              </p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
