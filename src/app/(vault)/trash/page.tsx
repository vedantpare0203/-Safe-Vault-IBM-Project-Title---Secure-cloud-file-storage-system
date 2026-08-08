import { Trash2 } from "lucide-react";

export default function TrashPage() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink">Trash</h1>
          <p className="mt-1 text-sm text-steel">
            Soft-deleted files. Restore or permanently delete.
          </p>
        </div>
        <button
          type="button"
          className="inline-flex items-center gap-2 px-3 py-2 text-sm font-medium text-breach border border-breach/30 rounded-md hover:bg-breach/10 transition-colors"
        >
          <Trash2 className="h-4 w-4" />
          Empty trash
        </button>
      </div>

      {/* Empty state */}
      <div className="border border-border rounded-lg p-16 text-center bg-surface">
        <Trash2 className="h-10 w-10 text-steel/40 mx-auto" />
        <h2 className="mt-4 font-display text-lg font-semibold text-ink">
          Trash is empty
        </h2>
        <p className="mt-2 text-sm text-steel max-w-md mx-auto">
          Deleted files appear here. You can restore them or permanently
          delete them — which also removes the ciphertext from the storage
          bucket.
        </p>
      </div>
    </div>
  );
}
