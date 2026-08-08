"use client";

import { Shield, Loader2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useAuth } from "@/components/providers/AuthProvider";
import { login, getLoginSalt } from "@/app/actions/auth";
import {
  deriveKek,
  deriveLoginVerifier,
  unwrapMasterKey,
} from "@/lib/crypto/keys";
import { importRsaPrivateKey } from "@/lib/crypto/rsa";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [passphrase, setPassphrase] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();
  const { setKeys } = useAuth();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      // 1. Fetch salt
      const saltHex = await getLoginSalt(email);

      // 2. Derive KEK and verifier
      const kek = await deriveKek(passphrase, saltHex);
      const verifierHex = await deriveLoginVerifier(kek);

      // 3. Authenticate with server
      const { wrappedMasterKey, encryptedRsaPrivateKey } = await login(
        email,
        verifierHex
      );

      // 4. Unwrap keys locally
      const mk = await unwrapMasterKey(wrappedMasterKey, kek);
      const rsaPriv = await importRsaPrivateKey(encryptedRsaPrivateKey, mk);

      // 5. Store in memory and redirect
      setKeys(mk, rsaPriv);
      toast.success("Vault unlocked");
      router.push("/files");
    } catch (err: any) {
      toast.error(err.message || "Invalid email or passphrase");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <main className="min-h-screen flex items-center justify-center bg-page px-4">
      <div className="w-full max-w-md space-y-8">
        <div className="text-center">
          <Link href="/" className="inline-flex items-center gap-2">
            <Shield className="h-8 w-8 text-sealed" />
            <span className="font-display text-xl font-bold tracking-tight text-ink">
              Secure Vault
            </span>
          </Link>
          <h1 className="mt-6 font-display text-2xl font-bold text-ink">
            Unlock your vault
          </h1>
          <p className="mt-2 text-sm text-steel">
            Enter your email and passphrase to decrypt your files.
          </p>
        </div>

        <form onSubmit={handleLogin} className="bg-surface border border-border rounded-lg p-6 space-y-4">
          <div className="space-y-2">
            <label htmlFor="login-email" className="block text-sm font-medium text-ink">
              Email
            </label>
            <input
              id="login-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full px-3 py-2 border border-input rounded-md bg-background text-ink text-sm placeholder:text-steel/50 focus:ring-2 focus:ring-sealed focus:border-sealed outline-none transition"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="login-passphrase" className="block text-sm font-medium text-ink">
              Passphrase
            </label>
            <input
              id="login-passphrase"
              type="password"
              required
              value={passphrase}
              onChange={(e) => setPassphrase(e.target.value)}
              placeholder="Enter your passphrase"
              className="w-full px-3 py-2 border border-input rounded-md bg-background text-ink text-sm placeholder:text-steel/50 focus:ring-2 focus:ring-sealed focus:border-sealed outline-none transition"
            />
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full py-2.5 px-4 bg-sealed text-sealed-foreground text-sm font-semibold rounded-md hover:bg-sealed/90 transition-colors flex items-center justify-center disabled:opacity-50"
          >
            {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Unlock vault"}
          </button>

          <div className="flex items-center justify-between text-xs text-steel">
            <Link href="/signup" className="hover:text-ink transition-colors">
              Create a vault
            </Link>
            <button type="button" className="hover:text-ink transition-colors">
              Recover with code
            </button>
          </div>
        </form>

        <p className="text-center text-xs text-steel">
          Your passphrase never leaves this browser. Keys are derived
          locally using PBKDF2-SHA-256 with 600,000 iterations.
        </p>
      </div>
    </main>
  );
}
