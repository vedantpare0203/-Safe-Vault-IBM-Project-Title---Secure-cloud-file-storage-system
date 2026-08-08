"use client";

import { Upload, FolderPlus, Download, Trash2, File as FileIcon, Loader2 } from "lucide-react";
import { useEffect, useState, useRef } from "react";
import { useAuth } from "@/components/providers/AuthProvider";
import { ShareDialog } from "@/components/ShareDialog";
import { ShowcaseDialog } from "@/components/ShowcaseDialog";
import { ManageSharesDialog } from "@/components/ManageSharesDialog";
import { getFiles, getUploadUrl, getDownloadUrl, registerFile, deleteFile } from "@/app/actions/storage";
import { generateDek, wrapDek, unwrapDek } from "@/lib/crypto/keys";
import { encryptMetadata, decryptMetadata } from "@/lib/crypto/metadata";
import { encryptFile, decryptFile } from "@/lib/crypto/file";
import { randomUUID } from "crypto";
import { v4 as uuidv4 } from "uuid";
import { toast } from "sonner";

export default function FilesPage() {
  const { masterKey } = useAuth();
  const [files, setFiles] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!masterKey) return;
    loadFiles();
  }, [masterKey]);

  const loadFiles = async () => {
    try {
      const dbFiles = await getFiles();
      const decrypted = await Promise.all(
        dbFiles.map(async (f) => {
          if (!f.fileKeys[0]) return null;
          const dek = await unwrapDek(f.fileKeys[0].wrappedDek, masterKey!);
          const name = await decryptMetadata(f.encryptedMetadata, dek, f.id);
          return { ...f, name, dek };
        })
      );
      setFiles(decrypted.filter(Boolean));
    } catch (err: any) {
      toast.error("Failed to load files: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !masterKey) return;
    setUploading(true);
    
    try {
      const fileId = uuidv4();
      const dek = await generateDek();
      
      // Encrypt file name
      const encryptedName = await encryptMetadata(file.name, dek, fileId);

      // Encrypt file data (In production, use Web Worker. For now, doing it here)
      const arrayBuffer = await file.arrayBuffer();
      const ciphertext = await encryptFile(arrayBuffer, dek, fileId);

      // Get presigned URL and upload
      const uploadUrl = await getUploadUrl(fileId, file.type || "application/octet-stream");
      const uploadRes = await fetch(uploadUrl, {
        method: "PUT",
        body: ciphertext,
        headers: {
          "Content-Type": file.type || "application/octet-stream",
        }
      });
      if (!uploadRes.ok) throw new Error("Failed to upload to S3");

      // Wrap DEK and save to DB
      const wrappedDek = await wrapDek(dek, masterKey);
      
      const ciphertextSize = ciphertext.byteLength;
      const chunkCount = Math.ceil(arrayBuffer.byteLength / (4 * 1024 * 1024)) || 1;
      
      // Compute SHA-256 hash of the ciphertext
      const hashBuffer = await crypto.subtle.digest("SHA-256", ciphertext);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      const contentHash = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
      
      await registerFile(fileId, encryptedName, ciphertextSize, chunkCount, contentHash, wrappedDek);

      toast.success("File encrypted and uploaded");
      loadFiles();
    } catch (err: any) {
      toast.error("Upload failed: " + err.message);
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleDownload = async (fileObj: any) => {
    try {
      const toastId = toast.loading(`Decrypting ${fileObj.name}...`);
      
      const downloadUrl = await getDownloadUrl(fileObj.id);
      const res = await fetch(downloadUrl);
      const ciphertext = await res.arrayBuffer();

      const plaintext = await decryptFile(ciphertext, fileObj.dek, fileObj.id);
      
      const blob = new Blob([plaintext]);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fileObj.name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      
      toast.success("File decrypted and downloaded", { id: toastId });
    } catch (err: any) {
      toast.error("Download failed: " + err.message);
    }
  };

  const handleDelete = async (fileId: string) => {
    try {
      await deleteFile(fileId);
      toast.success("File deleted");
      loadFiles();
    } catch (err: any) {
      toast.error("Failed to delete: " + err.message);
    }
  };

  if (!masterKey) {
    return <div className="p-8 text-center text-steel">Please log in to view files.</div>;
  }

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink">Files</h1>
          <p className="mt-1 text-sm text-steel">
            All files are encrypted client-side before upload.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input 
            type="file" 
            ref={fileInputRef} 
            onChange={handleFileUpload} 
            className="hidden" 
          />
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-md bg-sealed text-sealed-foreground hover:bg-sealed/90 transition-colors disabled:opacity-50"
          >
            {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            {uploading ? "Encrypting..." : "Encrypt and upload"}
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center p-12">
          <Loader2 className="h-8 w-8 animate-spin text-sealed" />
        </div>
      ) : files.length === 0 ? (
        <div className="border-2 border-dashed border-border rounded-lg p-16 text-center">
          <Upload className="h-10 w-10 text-steel/40 mx-auto" />
          <h2 className="mt-4 font-display text-lg font-semibold text-ink">
            Drop files here to encrypt and upload
          </h2>
          <p className="mt-2 text-sm text-steel max-w-md mx-auto">
            Files are encrypted in your browser using AES-256-GCM with per-file
            keys before being uploaded to storage. The server never sees plaintext.
          </p>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="mt-6 inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-md bg-sealed text-sealed-foreground hover:bg-sealed/90 transition-colors"
          >
            <Upload className="h-4 w-4" />
            Choose files
          </button>
        </div>
      ) : (
        <div className="bg-surface border border-border rounded-lg overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="bg-page border-b border-border">
              <tr>
                <th className="px-4 py-3 font-medium text-ink">Name</th>
                <th className="px-4 py-3 font-medium text-ink">Size</th>
                <th className="px-4 py-3 font-medium text-ink">Uploaded</th>
                <th className="px-4 py-3 font-medium text-ink text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {files.map((file) => (
                <tr key={file.id} className="hover:bg-accent/50 transition-colors">
                  <td className="px-4 py-3 text-ink flex items-center gap-2">
                    <FileIcon className="h-4 w-4 text-steel" />
                    {file.name}
                  </td>
                  <td className="px-4 py-3 text-steel">
                    {(Number(file.ciphertextSize) / 1024).toFixed(1)} KB
                  </td>
                  <td className="px-4 py-3 text-steel">
                    {new Date(file.createdAt).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3 text-right space-x-2">
                    <ShowcaseDialog file={file} />
                    <ManageSharesDialog fileId={file.id} fileName={file.name} />
                    <ShareDialog fileId={file.id} fileName={file.name} dek={file.dek} />
                    <button
                      onClick={() => handleDownload(file)}
                      className="p-2 text-steel hover:text-sealed transition-colors inline-flex items-center"
                      title="Download"
                    >
                      <Download className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(file.id)}
                      className="p-2 text-steel hover:text-breach transition-colors inline-flex items-center"
                      title="Delete"
                    >
                      <Trash2 className="h-4 w-4" />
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
