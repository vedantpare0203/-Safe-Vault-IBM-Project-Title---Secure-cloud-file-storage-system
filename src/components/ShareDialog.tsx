"use client";
import { useState } from "react";
import { Share2, Loader2, Users } from "lucide-react";
import { toast } from "sonner";
import { getRecipientPublicKey, createShare } from "@/app/actions/share";
import { importRsaPublicKey, wrapDekWithRsa } from "@/lib/crypto/rsa";

export function ShareDialog({ fileId, fileName, dek }: { fileId: string, fileName: string, dek: CryptoKey }) {
  const [isOpen, setIsOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);

  const handleShare = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      // 1. Get recipient
      const { id, rsaPublicKey } = await getRecipientPublicKey(email);

      // 2. Wrap DEK with recipient's public key
      const pubKey = await importRsaPublicKey(rsaPublicKey);
      const wrappedDek = await wrapDekWithRsa(dek, pubKey);

      // 3. Create Share
      await createShare(fileId, id, wrappedDek);

      // Simulate email sending for the demo
      toast.success(
        <div className="flex flex-col">
          <span>Shared <strong>{fileName}</strong> with {email}</span>
          <span className="text-xs opacity-80 mt-1">An email notification has been sent to the recipient.</span>
        </div>
      );
      setIsOpen(false);
      setEmail("");
    } catch (err: any) {
      toast.error(err.message || "Failed to share file");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <button
        onClick={() => setIsOpen(true)}
        className="p-2 text-steel hover:text-sealed transition-colors inline-flex items-center"
        title="Share"
      >
        <Share2 className="h-4 w-4" />
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-surface border border-border rounded-lg shadow-xl w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-lg font-semibold text-ink flex items-center gap-2">
                <Users className="h-5 w-5 text-sealed" />
                Share File
              </h3>
              <button
                onClick={() => setIsOpen(false)}
                className="text-steel hover:text-ink"
              >
                &times;
              </button>
            </div>
            
            <p className="text-sm text-steel mb-4">
              Enter the email of the person you want to share <strong>{fileName}</strong> with. 
              They must already have a Secure Vault account.
            </p>

            <form onSubmit={handleShare} className="space-y-4">
              <input
                type="email"
                required
                placeholder="recipient@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 border border-input rounded-md bg-background text-ink text-sm placeholder:text-steel/50 focus:ring-2 focus:ring-sealed focus:border-sealed outline-none transition"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-ink bg-transparent hover:bg-accent rounded-md transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-4 py-2 text-sm font-semibold rounded-md bg-sealed text-sealed-foreground hover:bg-sealed/90 transition-colors flex items-center disabled:opacity-50"
                >
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Share"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
