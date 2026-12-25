"use client";

import { Download } from "lucide-react";
import { fmtDate } from "@/components/business/api";
import { useBizData } from "@/components/business/use-biz-data";
import { EmptyState, ProgressBar, StatusPill } from "@/components/business/ui";

function downloadCsv(filename: string, rows: Record<string, unknown>[]) {
  if (rows.length === 0) return;
  const headers = Object.keys(rows[0]);
  const escape = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const csv = [headers.join(","), ...rows.map((r) => headers.map((h) => escape(r[h])).join(","))].join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  URL.revokeObjectURL(link.href);
}

export function ReportsClient() {
  const overview = useBizData<any>("/api/business/reports/overview");
  const tasks = useBizData<any[]>("/api/business/tasks");
  const kpis = useBizData<any[]>("/api/business/kpis");

  if (overview.loading) return <div className="biz-card biz-card-pad"><div className="biz-empty">Loading reports…</div></div>;
  if (overview.error) return <div className="biz-alert error">{overview.error}</div>;
  const data = overview.data;
  if (!data) return null;

  const maxVelocity = Math.max(1, ...data.velocity.map((v: any) => v.count));

  return (
    <>
      <div className="biz-toolbar">
        <div className="biz-page-sub">{data.quarter} · Exportable portfolio intelligence</div>
        <div className="biz-filters">
          <button className="biz-btn" onClick={() => downloadCsv("flybridge-project-health.csv", data.projectHealth ?? [])}><Download size={14} /> Project health CSV</button>
          <button className="biz-btn" onClick={() => downloadCsv("flybridge-tasks.csv", (tasks.data ?? []).map((t: any) => ({ title: t.title, status: t.status, priority: t.priority, progressPercent: t.progressPercent, dueDate: t.dueDate ? fmtDate(t.dueDate) : "", quarter: t.quarter })))}><Download size={14} /> Tasks CSV</button>
          <button className="biz-btn" onClick={() => downloadCsv("flybridge-kpis.csv", (kpis.data ?? []).map((k: any) => ({ title: k.title, target: k.targetValue, unit: k.unit, cadence: k.cadence, direction: k.direction, latestStatus: k.latestEntry?.status ?? "no_data", actual: k.latestEntry?.actualValue ?? "" })))}><Download size={14} /> KPIs CSV</button>
        </div>
      </div>

      <div className="biz-grid-4">
        <div className="biz-card biz-card-pad"><div className="biz-stat-label">Portfolio KPI score</div><div className="biz-stat-value">{data.stats.kpiScore}%</div><div className="biz-stat-meta">{data.stats.kpiHealth.achieved + data.stats.kpiHealth.on_track} metrics healthy</div></div>
        <div className="biz-card biz-card-pad"><div className="biz-stat-label">Task completion (7d)</div><div className="biz-stat-value">{data.stats.completedThisWeek}</div><div className="biz-stat-meta">{data.stats.openTasks} still open</div></div>
        <div className="biz-card biz-card-pad"><div className="biz-stat-label">Overdue tasks</div><div className="biz-stat-value" style={{ color: data.stats.overdueTasks ? "var(--biz-danger)" : undefined }}>{data.stats.overdueTasks}</div><div className="biz-stat-meta">{data.stats.dueThisWeek} due this week</div></div>
        <div className="biz-card biz-card-pad"><div className="biz-stat-label">People & goals</div><div className="biz-stat-value">{data.stats.people} <span style={{ fontSize: 15, color: "var(--biz-muted)", fontWeight: 500 }}>/ {data.stats.activeGoals}</span></div><div className="biz-stat-meta">Active people / active goals</div></div>
      </div>

      <div className="biz-grid-2">
        <div className="biz-card biz-card-pad">
          <div className="biz-card-head"><div><div className="biz-card-title">Project comparison</div><div className="biz-card-desc">Health, KPI progress and delivery load</div></div></div>
          {data.projectHealth.length === 0 ? <EmptyState title="No projects to compare" description="Create projects to see cross-business analytics." /> : (
            <div className="biz-table-wrap">
              <table className="biz-table">
                <thead><tr><th>Project</th><th>Health</th><th>KPI progress</th><th>Open</th><th>Overdue</th><th>Status</th></tr></thead>
                <tbody>
                  {data.projectHealth.map((p: any) => (
                    <tr key={p.id}>
                      <td className="primary">{p.name}</td>
                      <td style={{ width: 150 }}><ProgressBar value={p.healthScore} warn={p.healthScore < 60} /></td>
                      <td style={{ width: 150 }}><ProgressBar value={p.kpiProgress} /></td>
                      <td className="mono">{p.openTasks}</td>
                      <td className="mono" style={{ color: p.overdueTasks > 0 ? "var(--biz-danger)" : undefined }}>{p.overdueTasks}</td>
                      <td><StatusPill status={p.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
        <div className="biz-card biz-card-pad">
          <div className="biz-card-head"><div><div className="biz-card-title">Task status distribution</div><div className="biz-card-desc">All visible tasks</div></div></div>
          <div className="biz-chart">
            {data.statusBreakdown.map((s: any) => (
              <div className="biz-chart-col" key={s.status}>
                <span className="biz-item-sub mono">{s.count}</span>
                <div className="biz-chart-bar" style={{ height: `${Math.max(4, (s.count / Math.max(1, ...data.statusBreakdown.map((x: any) => x.count))) * 100)}%` }} />
                <span className="biz-chart-label">{s.status.replace(/_/g, " ")}</span>
              </div>
            ))}
          </div>
          <div className="biz-card-title" style={{ marginTop: 24, marginBottom: 10 }}>Weekly completion velocity</div>
          <div className="biz-chart">
            {data.velocity.map((v: any) => (
              <div className="biz-chart-col" key={v.label}>
                <span className="biz-item-sub mono">{v.count || ""}</span>
                <div className="biz-chart-bar" style={{ height: `${Math.max(4, (v.count / maxVelocity) * 100)}%` }} />
                <span className="biz-chart-label">{v.label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
