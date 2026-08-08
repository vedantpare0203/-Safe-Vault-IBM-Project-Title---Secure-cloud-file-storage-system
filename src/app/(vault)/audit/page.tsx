"use client";

import { Activity, ShieldAlert, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { getAuditLogs } from "@/app/actions/audit";
import { toast } from "sonner";

export default function AuditPage() {
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadLogs();
  }, []);

  const loadLogs = async () => {
    try {
      const data = await getAuditLogs();
      setLogs(data);
    } catch (err: any) {
      toast.error("Failed to load audit logs: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink flex items-center gap-2">
            <Activity className="h-6 w-6 text-sealed" />
            Audit Log
          </h1>
          <p className="mt-1 text-sm text-steel">
            Immutable chain of custody for all actions taken on your account and files.
          </p>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center p-12">
          <Loader2 className="h-8 w-8 animate-spin text-sealed" />
        </div>
      ) : logs.length === 0 ? (
        <div className="border border-border rounded-lg p-16 text-center bg-surface">
          <ShieldAlert className="h-10 w-10 text-steel/40 mx-auto" />
          <h2 className="mt-4 font-display text-lg font-semibold text-ink">
            No activity yet
          </h2>
        </div>
      ) : (
        <div className="bg-surface border border-border rounded-lg overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="bg-page border-b border-border">
              <tr>
                <th className="px-4 py-3 font-medium text-ink">Time</th>
                <th className="px-4 py-3 font-medium text-ink">Action</th>
                <th className="px-4 py-3 font-medium text-ink">Target</th>
                <th className="px-4 py-3 font-medium text-ink">IP / User Agent</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {logs.map((log) => (
                <tr key={log.id} className="hover:bg-accent/50 transition-colors">
                  <td className="px-4 py-3 text-steel">
                    {new Date(log.createdAt).toLocaleString()}
                  </td>
                  <td className="px-4 py-3 text-ink font-medium">
                    {log.action}
                  </td>
                  <td className="px-4 py-3 text-steel font-mono text-xs">
                    {log.fileId || log.shareId || "-"}
                  </td>
                  <td className="px-4 py-3 text-steel text-xs truncate max-w-[200px]" title={log.userAgent}>
                    {log.ip} / {log.userAgent}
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
