"use client";

import { FolderLock, Users, Activity, LogOut, Shield, Lock, Loader2 } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { logout, getLoginSalt, getVaultUnlockData, login } from "@/app/actions/auth";
import { useAuth } from "@/components/providers/AuthProvider";
import { useState, useEffect } from "react";
import { deriveKek, unwrapMasterKey, deriveLoginVerifier } from "@/lib/crypto/keys";
import { importRsaPrivateKey } from "@/lib/crypto/rsa";
import { toast } from "sonner";

const NAV_ITEMS = [
  { name: "My Vault", href: "/files", icon: FolderLock },
  { name: "Shared with me", href: "/shared", icon: Users },
  { name: "Audit Log", href: "/audit", icon: Activity },
];

export default function VaultLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { masterKey, setKeys, clearKeys } = useAuth();

  const [showRelock, setShowRelock] = useState(false);
  const [passphrase, setPassphrase] = useState("");
  const [unlocking, setUnlocking] = useState(false);
  const [sessionEmail, setSessionEmail] = useState("");

  // When masterKey is null (e.g. after page refresh), check if we have a valid session.
  // If yes: show the re-unlock overlay instead of redirecting.
  useEffect(() => {
    if (masterKey) {
      setShowRelock(false);
      return;
    }
    // Check session
    getVaultUnlockData().then((data) => {
      if (!data) {
        // No session at all — redirect to login
        router.push("/login");
      } else {
        setSessionEmail(data.email);
        setShowRelock(true);
      }
    }).catch(() => {
      router.push("/login");
    });
  }, [masterKey]);

  const handleLogout = async () => {
    await logout();
    clearKeys();
    router.push("/login");
  };

  const handleReUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setUnlocking(true);
    try {
      const saltHex = await getLoginSalt(sessionEmail);
      const kek = await deriveKek(passphrase, saltHex);
      const verifierHex = await deriveLoginVerifier(kek);
      const { wrappedMasterKey, encryptedRsaPrivateKey } = await login(sessionEmail, verifierHex);
      const mk = await unwrapMasterKey(wrappedMasterKey, kek);
      const rsaPriv = await importRsaPrivateKey(encryptedRsaPrivateKey, mk);
      setKeys(mk, rsaPriv);
      setPassphrase("");
      setShowRelock(false);
      toast.success("Vault unlocked");
    } catch {
      toast.error("Wrong passphrase. Try again.");
    } finally {
      setUnlocking(false);
    }
  };

  return (
    <div className="flex h-screen bg-page overflow-hidden">
      {/* Sidebar */}
      <aside className="w-64 flex-shrink-0 bg-surface border-r border-border flex flex-col">
        <div className="p-6">
          <Link href="/" className="inline-flex items-center gap-2 group">
            <Shield className="h-6 w-6 text-sealed group-hover:scale-110 transition-transform" />
            <span className="font-display text-lg font-bold tracking-tight text-ink">
              Secure Vault
            </span>
          </Link>
        </div>

        <nav className="flex-1 px-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.name}
                href={item.href}
                className={`flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-all duration-200 ${
                  isActive
                    ? "bg-sealed/10 text-sealed scale-100"
                    : "text-steel hover:bg-accent hover:text-ink hover:translate-x-1"
                }`}
              >
                <item.icon className={`h-4 w-4 transition-colors ${isActive ? "text-sealed" : ""}`} />
                {item.name}
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-border">
          <button
            onClick={handleLogout}
            className="flex items-center gap-3 w-full px-3 py-2 rounded-md text-sm font-medium text-steel hover:bg-breach/10 hover:text-breach transition-all duration-200 group"
          >
            <LogOut className="h-4 w-4 group-hover:-translate-x-1 transition-transform" />
            Lock vault
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 overflow-y-auto bg-page relative">
        <div className="max-w-6xl mx-auto p-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
          {children}
        </div>
      </main>

      {/* Re-unlock overlay — shown on refresh when session exists but MK is gone from memory */}
      {showRelock && (
        <div className="fixed inset-0 z-50 bg-page/95 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm space-y-6">
            <div className="text-center">
              <div className="inline-flex items-center justify-center h-14 w-14 rounded-full bg-sealed/10 mb-4">
                <Lock className="h-7 w-7 text-sealed" />
              </div>
              <h2 className="font-display text-2xl font-bold text-ink">Vault locked</h2>
              <p className="mt-2 text-sm text-steel">
                Your session is still active, but the encryption key was cleared from memory.<br />
                Re-enter your passphrase to unlock.
              </p>
              <p className="mt-1 text-xs text-steel/60 font-mono">{sessionEmail}</p>
            </div>

            <form onSubmit={handleReUnlock} className="bg-surface border border-border rounded-lg p-6 space-y-4">
              <div className="space-y-2">
                <label htmlFor="relock-passphrase" className="block text-sm font-medium text-ink">
                  Passphrase
                </label>
                <input
                  id="relock-passphrase"
                  type="password"
                  required
                  autoFocus
                  value={passphrase}
                  onChange={(e) => setPassphrase(e.target.value)}
                  placeholder="Enter your passphrase"
                  className="w-full px-3 py-2 border border-input rounded-md bg-background text-ink text-sm placeholder:text-steel/50 focus:ring-2 focus:ring-sealed focus:border-sealed outline-none transition"
                />
              </div>

              <button
                type="submit"
                disabled={unlocking}
                className="w-full py-2.5 px-4 bg-sealed text-sealed-foreground text-sm font-semibold rounded-md hover:bg-sealed/90 transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {unlocking ? <Loader2 className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />}
                {unlocking ? "Unlocking..." : "Unlock vault"}
              </button>

              <button
                type="button"
                onClick={handleLogout}
                className="w-full text-xs text-steel hover:text-ink transition-colors text-center py-1"
              >
                Sign in as a different user
              </button>
            </form>

            <p className="text-center text-xs text-steel">
              Passphrase never leaves this browser. Keys are derived locally.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
