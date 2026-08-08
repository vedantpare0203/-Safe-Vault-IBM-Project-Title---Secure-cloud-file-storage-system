"use client";
import { useState, useEffect } from "react";
import { Users, Loader2, ShieldX, X } from "lucide-react";
import { getFileShares, revokeShare } from "@/app/actions/share";
import { toast } from "sonner";

export function ManageSharesDialog({ fileId, fileName }: { fileId: string, fileName: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const [shares, setShares] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [revoking, setRevoking] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      loadShares();
    }
  }, [isOpen]);

  const loadShares = async () => {
    setLoading(true);
    try {
      const data = await getFileShares(fileId);
      setShares(data);
    } catch (err: any) {
      toast.error("Failed to load shares: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleRevoke = async (shareId: string) => {
    setRevoking(shareId);
    try {
      await revokeShare(shareId);
      toast.success("Access revoked successfully");
      setShares(shares.filter(s => s.id !== shareId));
    } catch (err: any) {
      toast.error("Failed to revoke access: " + err.message);
    } finally {
      setRevoking(null);
    }
  };

  return (
    <>
      <button
        onClick={() => setIsOpen(true)}
        className="p-2 text-steel hover:text-ink transition-colors inline-flex items-center"
        title="Manage Access"
      >
        <Users className="h-4 w-4" />
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 animate-in fade-in duration-200">
          <div className="bg-surface border border-border rounded-lg shadow-xl w-full max-w-md p-6 relative">
            <button
              onClick={() => setIsOpen(false)}
              className="absolute top-4 right-4 text-steel hover:text-ink"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="flex items-center gap-2 mb-4">
              <Users className="h-5 w-5 text-sealed" />
              <h3 className="font-display text-lg font-semibold text-ink">
                Manage Access
              </h3>
            </div>
            
            <p className="text-sm text-steel mb-6">
              People who have access to <strong>{fileName}</strong>.
            </p>

            {loading ? (
              <div className="flex justify-center p-8">
                <Loader2 className="h-6 w-6 animate-spin text-sealed" />
              </div>
            ) : shares.length === 0 ? (
              <div className="text-center p-8 border border-dashed border-border rounded-md">
                <p className="text-sm text-steel">This file isn't shared with anyone yet.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {shares.map(share => (
                  <div key={share.id} className="flex items-center justify-between p-3 border border-border rounded-md bg-page">
                    <span className="text-sm text-ink">{share.grantee.email}</span>
                    <button
                      onClick={() => handleRevoke(share.id)}
                      disabled={revoking === share.id}
                      className="text-xs font-medium text-breach hover:bg-breach/10 px-2 py-1 rounded transition-colors flex items-center gap-1 disabled:opacity-50"
                    >
                      {revoking === share.id ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <ShieldX className="h-3 w-3" />
                      )}
                      Revoke
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
