import { encryptFile, decryptFile } from "../crypto/file";

self.onmessage = async (e: MessageEvent) => {
  const { id, action, fileData, dek, fileId } = e.data;
  try {
    if (action === "encrypt") {
      const result = await encryptFile(fileData, dek, fileId);
      self.postMessage({ id, type: "success", result }, [result]);
    } else if (action === "decrypt") {
      const result = await decryptFile(fileData, dek, fileId);
      self.postMessage({ id, type: "success", result }, [result]);
    } else {
      throw new Error(`Unknown action: ${action}`);
    }
  } catch (error: any) {
    self.postMessage({ id, type: "error", error: error.message });
  }
};
