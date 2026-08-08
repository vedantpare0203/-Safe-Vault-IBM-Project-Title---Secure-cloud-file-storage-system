import { Shield, Lock, Eye, FileCheck } from "lucide-react";
import Link from "next/link";

export default function HomePage() {
  return (
    <main className="flex flex-col min-h-screen">
      {/* Header */}
      <header className="border-b border-border bg-surface">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Shield className="h-6 w-6 text-sealed" />
            <span className="font-display text-lg font-bold tracking-tight text-ink">
              Secure Vault
            </span>
          </div>
          <nav className="flex items-center gap-4">
            <Link
              href="/login"
              className="text-sm font-medium text-steel hover:text-ink transition-colors"
            >
              Log in
            </Link>
            <Link
              href="/signup"
              className="inline-flex items-center justify-center px-4 py-2 text-sm font-medium rounded-md bg-sealed text-sealed-foreground hover:bg-sealed/90 transition-colors"
            >
              Create vault
            </Link>
          </nav>
        </div>
      </header>

      {/* Hero */}
      <section className="flex-1 flex items-center justify-center px-6">
        <div className="max-w-2xl text-center">
          <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-ink leading-tight">
            Your files, encrypted
            <br />
            before they leave your browser
          </h1>
          <p className="mt-6 text-lg text-steel max-w-xl mx-auto leading-relaxed">
            Zero-knowledge file storage for healthcare and legal teams. The
            server never sees your plaintext — only you hold the key.
          </p>
          <div className="mt-10 flex items-center justify-center gap-4">
            <Link
              href="/signup"
              className="inline-flex items-center justify-center px-6 py-3 text-sm font-semibold rounded-md bg-sealed text-sealed-foreground hover:bg-sealed/90 transition-colors"
            >
              Create your vault
            </Link>
            <Link
              href="/security"
              className="inline-flex items-center justify-center px-6 py-3 text-sm font-medium rounded-md border border-border text-ink hover:bg-accent transition-colors"
            >
              How it works
            </Link>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="border-t border-border bg-surface">
        <div className="max-w-6xl mx-auto px-6 py-16">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            <Feature
              icon={<Lock className="h-5 w-5" />}
              title="Client-side encryption"
              description="AES-256-GCM with per-file keys. Encryption happens in your browser — the server never touches plaintext."
            />
            <Feature
              icon={<Shield className="h-5 w-5" />}
              title="Zero-knowledge server"
              description="Passphrase never leaves the browser. Key hierarchy uses PBKDF2 + envelope encryption."
            />
            <Feature
              icon={<Eye className="h-5 w-5" />}
              title="Chain of custody"
              description="Append-only audit log with per-file timeline. Know who accessed what, when, from where."
            />
            <Feature
              icon={<FileCheck className="h-5 w-5" />}
              title="Tamper detection"
              description="GCM authentication tags and content hashes catch any modification to your stored ciphertext."
            />
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border">
        <div className="max-w-6xl mx-auto px-6 py-6 text-center">
          <p className="text-xs text-steel">
            Secure Vault — Encrypted cloud file storage.
            <br />
            Files encrypted client-side with AES-256-GCM. Zero plaintext on the server.
          </p>
        </div>
      </footer>
    </main>
  );
}

function Feature({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="space-y-3">
      <div className="inline-flex items-center justify-center h-10 w-10 rounded-md bg-sealed/10 text-sealed">
        {icon}
      </div>
      <h3 className="font-display text-sm font-semibold text-ink">{title}</h3>
      <p className="text-sm text-steel leading-relaxed">{description}</p>
    </div>
  );
}
