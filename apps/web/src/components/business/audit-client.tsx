"use client";

import { fmtDate } from "@/components/business/api";
import { useBizData } from "@/components/business/use-biz-data";
import { EmptyState } from "@/components/business/ui";

export function AuditClient() {
  const { data, loading, error } = useBizData<any[]>("/api/business/audit-logs");
  return (
    <div className="biz-card">
      {loading ? <div className="biz-empty">Loading audit log…</div> : error ? <div className="biz-alert error">{error}</div> : !data || data.length === 0 ? (
        <EmptyState title="No activity recorded" description="Mutations from the dashboard and Claude MCP appear here." />
      ) : (
        <div className="biz-table-wrap">
          <table className="biz-table">
            <thead><tr><th>When</th><th>Actor</th><th>Source</th><th>Action</th><th>Entity</th><th>Details</th></tr></thead>
            <tbody>
              {data.map((log) => (
                <tr key={log._id}>
                  <td className="mono">{fmtDate(log.createdAt)}</td>
                  <td className="primary">{log.actorName || "Unknown"}<div className="biz-item-sub">{log.actorEmail}</div></td>
                  <td>{log.actorSource === "mcp" ? <span className="biz-pill info">Claude MCP</span> : <span className="biz-pill neutral">Web</span>}</td>
                  <td className="mono" style={{ color: "var(--biz-text)" }}>{log.action}</td>
                  <td className="mono">{log.entityType} {log.entityId ? `· ${log.entityId.slice(-6)}` : ""}</td>
                  <td style={{ maxWidth: 320, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{log.meta && Object.keys(log.meta).length ? JSON.stringify(log.meta).slice(0, 120) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
