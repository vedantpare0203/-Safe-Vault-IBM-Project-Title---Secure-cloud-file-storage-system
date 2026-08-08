"use client";

import { Shield, AlertTriangle, Loader2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useAuth } from "@/components/providers/AuthProvider";
import { register } from "@/app/actions/auth";
import {
  deriveKek,
  deriveLoginVerifier,
  generateMasterKey,
  wrapMasterKey,
} from "@/lib/crypto/keys";
import {
  generateRsaKeyPair,
  exportRsaPublicKey,
  exportRsaPrivateKey,
} from "@/lib/crypto/rsa";
import { bufferToHex } from "@/lib/crypto/utils";

export default function SignupPage() {
  const [email, setEmail] = useState("");
  const [passphrase, setPassphrase] = useState("");
  const [confirm, setConfirm] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();
  const { setKeys } = useAuth();

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (passphrase !== confirm) {
      toast.error("Passphrases do not match");
      return;
    }
    if (passphrase.length < 8) {
      toast.error("Passphrase must be at least 8 characters");
      return;
    }

    setIsLoading(true);
    try {
      // 1. Generate salt & KEK
      const saltBuf = crypto.getRandomValues(new Uint8Array(16));
      const saltHex = bufferToHex(saltBuf);
      const kek = await deriveKek(passphrase, saltHex);

      // 2. Derive login verifier
      const verifierHex = await deriveLoginVerifier(kek);

      // 3. Generate and wrap MK
      const mk = await generateMasterKey();
      const wrappedMk = await wrapMasterKey(mk, kek);

      // 4. Generate RSA pair for sharing
      const rsaPair = await generateRsaKeyPair();
      const pubJwk = await exportRsaPublicKey(rsaPair.publicKey);
      const privEnc = await exportRsaPrivateKey(rsaPair.privateKey, mk);

      // 5. Register with server
      await register(
        email,
        verifierHex,
        saltHex,
        wrappedMk,
        "none", // No recovery implemented yet
        pubJwk,
        privEnc
      );

      // 6. Store keys in memory and redirect
      setKeys(mk, rsaPair.privateKey);
      toast.success("Vault created successfully");
      router.push("/files");
    } catch (err: any) {
      toast.error(err.message || "Failed to create vault");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <main className="min-h-screen flex items-center justify-center bg-page px-4 py-12">
      <div className="w-full max-w-md space-y-8">
        <div className="text-center">
          <Link href="/" className="inline-flex items-center gap-2">
            <Shield className="h-8 w-8 text-sealed" />
            <span className="font-display text-xl font-bold tracking-tight text-ink">
              Secure Vault
            </span>
          </Link>
          <h1 className="mt-6 font-display text-2xl font-bold text-ink">
            Create your vault
          </h1>
          <p className="mt-2 text-sm text-steel">
            Your passphrase encrypts everything. Choose a strong one.
          </p>
        </div>

        <form onSubmit={handleSignup} className="bg-surface border border-border rounded-lg p-6 space-y-4">
          <div className="space-y-2">
            <label htmlFor="signup-email" className="block text-sm font-medium text-ink">
              Email
            </label>
            <input
              id="signup-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full px-3 py-2 border border-input rounded-md bg-background text-ink text-sm placeholder:text-steel/50 focus:ring-2 focus:ring-sealed focus:border-sealed outline-none transition"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="signup-passphrase" className="block text-sm font-medium text-ink">
              Passphrase
            </label>
            <input
              id="signup-passphrase"
              type="password"
              required
              value={passphrase}
              onChange={(e) => setPassphrase(e.target.value)}
              placeholder="Choose a strong passphrase"
              className="w-full px-3 py-2 border border-input rounded-md bg-background text-ink text-sm placeholder:text-steel/50 focus:ring-2 focus:ring-sealed focus:border-sealed outline-none transition"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="signup-confirm" className="block text-sm font-medium text-ink">
              Confirm passphrase
            </label>
            <input
              id="signup-confirm"
              type="password"
              required
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              placeholder="Re-enter your passphrase"
              className="w-full px-3 py-2 border border-input rounded-md bg-background text-ink text-sm placeholder:text-steel/50 focus:ring-2 focus:ring-sealed focus:border-sealed outline-none transition"
            />
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full py-2.5 px-4 bg-sealed text-sealed-foreground text-sm font-semibold rounded-md hover:bg-sealed/90 transition-colors flex items-center justify-center disabled:opacity-50"
          >
            {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Create vault"}
          </button>
        </form>

        <div className="bg-surface border border-open/30 rounded-lg p-4 flex gap-3">
          <AlertTriangle className="h-5 w-5 text-open flex-shrink-0 mt-0.5" />
          <div className="text-xs text-steel leading-relaxed">
            <p className="font-semibold text-ink">There is no password reset.</p>
            <p className="mt-1">
              If you lose your passphrase and recovery code, your files are
              permanently inaccessible. The server cannot decrypt them.
            </p>
          </div>
        </div>

        <p className="text-center text-xs text-steel">
          Already have a vault?{" "}
          <Link href="/login" className="text-sealed hover:underline">
            Log in
          </Link>
        </p>
      </div>
    </main>
  );
}
