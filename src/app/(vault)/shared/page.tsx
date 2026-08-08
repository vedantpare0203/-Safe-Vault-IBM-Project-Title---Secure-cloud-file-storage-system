"use client";

import { Download, File as FileIcon, Loader2, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/providers/AuthProvider";
import { getSharedFiles } from "@/app/actions/share";
import { getDownloadUrl } from "@/app/actions/storage";
import { unwrapDekWithRsa } from "@/lib/crypto/rsa";
import { decryptMetadata } from "@/lib/crypto/metadata";
import { decryptFile } from "@/lib/crypto/file";
import { toast } from "sonner";

export default function SharedPage() {
  const { rsaPrivateKey } = useAuth();
  const [shares, setShares] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!rsaPrivateKey) return;
    loadSharedFiles();
  }, [rsaPrivateKey]);

  const loadSharedFiles = async () => {
    try {
      const dbShares = await getSharedFiles();
      const decrypted = await Promise.all(
        dbShares.map(async (share) => {
          if (!share.file.fileKeys[0]) return null;
          // Unwrap DEK using our RSA Private Key
          const dek = await unwrapDekWithRsa(share.file.fileKeys[0].wrappedDek, rsaPrivateKey!);
          // Decrypt original file name
          const name = await decryptMetadata(share.file.encryptedMetadata, dek, share.file.id);
          return { ...share, name, dek };
        })
      );
      setShares(decrypted.filter(Boolean));
    } catch (err: any) {
      toast.error("Failed to load shared files: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = async (shareObj: any) => {
    try {
      const toastId = toast.loading(`Decrypting ${shareObj.name}...`);
      
      const downloadUrl = await getDownloadUrl(shareObj.file.id);
      const res = await fetch(downloadUrl);
      const ciphertext = await res.arrayBuffer();

      const plaintext = await decryptFile(ciphertext, shareObj.dek, shareObj.file.id);
      
      const blob = new Blob([plaintext]);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = shareObj.name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      
      toast.success("File decrypted and downloaded", { id: toastId });
    } catch (err: any) {
      toast.error("Download failed: " + err.message);
    }
  };

  if (!rsaPrivateKey) {
    return <div className="p-8 text-center text-steel">Please log in to view shared files.</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink">Shared with me</h1>
          <p className="mt-1 text-sm text-steel">
            Files shared securely using your RSA public key.
          </p>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center p-12">
          <Loader2 className="h-8 w-8 animate-spin text-sealed" />
        </div>
      ) : shares.length === 0 ? (
        <div className="border-2 border-dashed border-border rounded-lg p-16 text-center">
          <Users className="h-10 w-10 text-steel/40 mx-auto" />
          <h2 className="mt-4 font-display text-lg font-semibold text-ink">
            No files shared with you yet
          </h2>
          <p className="mt-2 text-sm text-steel max-w-md mx-auto">
            When someone shares a file with you, it will appear here. The file is encrypted
            with a key only you can unwrap.
          </p>
        </div>
      ) : (
        <div className="bg-surface border border-border rounded-lg overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="bg-page border-b border-border">
              <tr>
                <th className="px-4 py-3 font-medium text-ink">Name</th>
                <th className="px-4 py-3 font-medium text-ink">Shared By</th>
                <th className="px-4 py-3 font-medium text-ink">Size</th>
                <th className="px-4 py-3 font-medium text-ink text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {shares.map((share) => (
                <tr key={share.id} className="hover:bg-accent/50 transition-colors">
                  <td className="px-4 py-3 text-ink flex items-center gap-2">
                    <FileIcon className="h-4 w-4 text-steel" />
                    {share.name}
                  </td>
                  <td className="px-4 py-3 text-steel">
                    {share.file.owner.email}
                  </td>
                  <td className="px-4 py-3 text-steel">
                    {(Number(share.file.ciphertextSize) / 1024).toFixed(1)} KB
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => handleDownload(share)}
                      className="p-2 text-steel hover:text-sealed transition-colors inline-flex items-center"
                      title="Download"
                    >
                      <Download className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
