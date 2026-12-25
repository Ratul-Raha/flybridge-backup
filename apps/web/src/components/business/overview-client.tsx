"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  FolderKanban,
  ListTodo,
  Plus,
  Target,
} from "lucide-react";
import { bizFetch, fmtDate } from "@/components/business/api";
import { useBizData } from "@/components/business/use-biz-data";
import { EmptyState, Field, Modal, ProgressBar, StatusPill } from "@/components/business/ui";

export function OverviewClient() {
  const { data, loading, error, refresh } = useBizData<any>("/api/business/reports/overview");
  const [showNew, setShowNew] = useState(false);
  const [form, setForm] = useState({ name: "", code: "", description: "", priority: "medium" });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [toast, setToast] = useState("");

  async function createProject(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFormError("");
    try {
      await bizFetch("/api/business/projects", { method: "POST", body: JSON.stringify(form) });
      setShowNew(false);
      setForm({ name: "", code: "", description: "", priority: "medium" });
      setToast("Project created");
      refresh();
      setTimeout(() => setToast(""), 3000);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not create project");
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <div className="biz-card biz-card-pad"><div className="biz-empty">Loading executive overview…</div></div>;
  if (error) return <div className="biz-alert error">{error}</div>;
  if (!data) return null;

  const s = data.stats;
  const maxVelocity = Math.max(1, ...data.velocity.map((v: any) => v.count));
  const totalKpi = Object.values(s.kpiHealth as Record<string, number>).reduce((a, b) => a + b, 0);
  const onTrack = s.kpiHealth.on_track + s.kpiHealth.achieved;
  const atRisk = s.kpiHealth.at_risk;
  const offTrack = s.kpiHealth.off_track;
  const noData = s.kpiHealth.no_data;
  const donut = `conic-gradient(var(--biz-success) 0 ${(onTrack / Math.max(1, totalKpi)) * 100}%, var(--biz-warn) ${(onTrack / Math.max(1, totalKpi)) * 100}% ${((onTrack + atRisk) / Math.max(1, totalKpi)) * 100}%, var(--biz-danger) ${((onTrack + atRisk) / Math.max(1, totalKpi)) * 100}% ${((onTrack + atRisk + offTrack) / Math.max(1, totalKpi)) * 100}%, var(--biz-border-strong) ${((onTrack + atRisk + offTrack) / Math.max(1, totalKpi)) * 100}% 100%)`;

  return (
    <>
      {toast ? <div className="biz-alert success">{toast}</div> : null}
      <div className="biz-toolbar">
        <div>
          <div className="biz-page-sub">{data.quarter} · Live portfolio snapshot</div>
        </div>
        <div className="biz-filters">
          <Link href="/business/reports" className="biz-btn">View reports <ArrowUpRight size={14} /></Link>
          <button className="biz-btn biz-btn-accent" onClick={() => setShowNew(true)}><Plus size={15} /> New project</button>
        </div>
      </div>

      <div className="biz-grid-4">
        <div className="biz-card biz-card-pad">
          <div className="biz-stat-label">Active projects <span className="biz-stat-icon"><FolderKanban size={15} /></span></div>
          <div className="biz-stat-value">{s.activeProjects}</div>
          <div className="biz-stat-meta"><span className="biz-pill neutral">{s.totalProjects} total</span> across portfolio</div>
          <div className="biz-sparkline">{[30, 45, 40, 60, 55, 80, 100].map((h, i) => <span key={i} style={{ height: `${h}%` }} />)}</div>
        </div>
        <div className="biz-card biz-card-pad">
          <div className="biz-stat-label">Open tasks <span className="biz-stat-icon"><ListTodo size={15} /></span></div>
          <div className="biz-stat-value">{s.openTasks}</div>
          <div className="biz-stat-meta"><span className="biz-pill good">{s.completedThisWeek} done this week</span></div>
          <div className="biz-sparkline">{data.velocity.map((v: any, i: number) => <span key={i} style={{ height: `${Math.max(10, (v.count / maxVelocity) * 100)}%` }} />)}</div>
        </div>
        <div className="biz-card biz-card-pad">
          <div className="biz-stat-label">Overdue / due soon <span className="biz-stat-icon"><AlertTriangle size={15} /></span></div>
          <div className="biz-stat-value">{s.overdueTasks} <span style={{ fontSize: 15, color: "var(--biz-muted)", fontWeight: 500 }}>/ {s.dueThisWeek}</span></div>
          <div className="biz-stat-meta"><span className={`biz-pill ${s.overdueTasks > 0 ? "bad" : "good"}`}>{s.overdueTasks > 0 ? "Needs attention" : "All clear"}</span></div>
          <div className="biz-sparkline">{[20, 35, 25, 50, 40, 30, 22].map((h, i) => <span key={i} style={{ height: `${h}%` }} />)}</div>
        </div>
        <div className="biz-card biz-card-pad">
          <div className="biz-stat-label">KPI health score <span className="biz-stat-icon"><Target size={15} /></span></div>
          <div className="biz-stat-value">{s.kpiScore}%</div>
          <div className="biz-stat-meta"><span className="biz-pill info">{s.activeGoals} active goals</span> · {s.people} people</div>
          <div className="biz-sparkline">{[35, 42, 48, 52, 60, 72, Math.max(10, s.kpiScore)].map((h, i) => <span key={i} style={{ height: `${h}%` }} />)}</div>
        </div>
      </div>

      <div className="biz-grid-2">
        <div className="biz-card biz-card-pad">
          <div className="biz-card-head">
            <div>
              <div className="biz-card-title">Project health</div>
              <div className="biz-card-desc">Weighted KPI + task progress, minus overdue drag</div>
            </div>
            <Link href="/business/projects" className="biz-btn" style={{ padding: "6px 10px" }}>All projects</Link>
          </div>
          {data.projectHealth.length === 0 ? (
            <EmptyState title="No projects yet" description="Create your first business project to start tracking KPIs and tasks." />
          ) : (
            <div className="biz-table-wrap">
              <table className="biz-table">
                <thead><tr><th>Project</th><th>Status</th><th>Health</th><th>Open</th><th>Overdue</th><th>Due</th></tr></thead>
                <tbody>
                  {data.projectHealth.map((p: any) => (
                    <tr key={p.id}>
                      <td className="primary"><Link className="biz-row-link" href={`/business/projects/${p.id}`}>{p.name}</Link><div className="biz-item-sub">{p.code || "—"}</div></td>
                      <td><StatusPill status={p.status} /></td>
                      <td style={{ width: 170 }}><ProgressBar value={p.healthScore} warn={p.healthScore < 60} /></td>
                      <td className="mono">{p.openTasks}</td>
                      <td className="mono" style={{ color: p.overdueTasks > 0 ? "var(--biz-danger)" : undefined }}>{p.overdueTasks}</td>
                      <td>{fmtDate(p.dueDate)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div className="biz-card biz-card-pad">
            <div className="biz-card-head" style={{ marginBottom: 12 }}>
              <div><div className="biz-card-title">KPI status mix</div><div className="biz-card-desc">Latest check-in per active KPI</div></div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
              <div className="biz-donut" style={{ background: donut }}>
                <div className="biz-donut-inner"><strong>{s.kpiScore}%</strong><span>Healthy</span></div>
              </div>
              <div className="biz-legend" style={{ flex: 1, marginTop: 0 }}>
                <div className="biz-legend-row"><span><i className="biz-legend-swatch" style={{ background: "var(--biz-success)" }} />On track / achieved</span><b>{onTrack}</b></div>
                <div className="biz-legend-row"><span><i className="biz-legend-swatch" style={{ background: "var(--biz-warn)" }} />At risk</span><b>{atRisk}</b></div>
                <div className="biz-legend-row"><span><i className="biz-legend-swatch" style={{ background: "var(--biz-danger)" }} />Off track</span><b>{offTrack}</b></div>
                <div className="biz-legend-row"><span><i className="biz-legend-swatch" style={{ background: "var(--biz-border-strong)" }} />No data</span><b>{noData}</b></div>
              </div>
            </div>
          </div>
          <div className="biz-card biz-card-pad">
            <div className="biz-card-head" style={{ marginBottom: 10 }}>
              <div><div className="biz-card-title">Completion velocity</div><div className="biz-card-desc">Tasks completed · last 7 days</div></div>
            </div>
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
      </div>

      <div className="biz-grid-2">
        <div className="biz-card biz-card-pad">
          <div className="biz-card-head">
            <div><div className="biz-card-title">{data.quarter} goals</div><div className="biz-card-desc">Quarterly objectives across the portfolio</div></div>
            <Link href="/business/goals" className="biz-btn" style={{ padding: "6px 10px" }}>Manage goals</Link>
          </div>
          {data.goals.length === 0 ? <EmptyState title="No quarterly goals" description="Set company or project goals to align the team." /> : (
            <div className="biz-list">
              {data.goals.map((g: any) => (
                <div className="biz-list-item" key={g.id}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="biz-item-title">{g.title}</div>
                    <div className="biz-item-sub">{g.quarter} {g.projectId ? "· Project goal" : "· Company goal"}</div>
                  </div>
                  <div style={{ width: 150 }}><ProgressBar value={g.progressPercent} /></div>
                  <StatusPill status={g.status} />
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="biz-card biz-card-pad">
          <div className="biz-card-head">
            <div><div className="biz-card-title">Recent activity</div><div className="biz-card-desc">Latest changes from web and MCP</div></div>
            <Activity size={16} style={{ color: "var(--biz-muted-2)" }} />
          </div>
          {data.recentActivity.length === 0 ? <EmptyState title="Quiet for now" description="Actions across projects and tasks will appear here." /> : (
            <div className="biz-list">
              {data.recentActivity.slice(0, 6).map((a: any) => (
                <div className="biz-list-item" key={a.id}>
                  <div style={{ display: "flex", gap: 10, alignItems: "center", minWidth: 0 }}>
                    <span className="biz-activity-dot" />
                    <div style={{ minWidth: 0 }}>
                      <div className="biz-item-title">{a.actorName} <span style={{ color: "var(--biz-muted)", fontWeight: 400 }}>{a.action}</span></div>
                      <div className="biz-item-sub">{fmtDate(a.createdAt)} · {a.actorSource === "mcp" ? "Claude MCP" : "Web"}</div>
                    </div>
                  </div>
                  {a.actorSource === "mcp" ? <span className="biz-pill info">MCP</span> : null}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {showNew ? (
        <Modal title="Create project" onClose={() => setShowNew(false)}>
          {formError ? <div className="biz-alert error">{formError}</div> : null}
          <form onSubmit={createProject}>
            <div className="biz-form-grid">
              <Field label="Project name" span2><input className="biz-input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. FlyBridge Growth" required /></Field>
              <Field label="Short code"><input className="biz-input" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="FBG" /></Field>
              <Field label="Priority"><select className="biz-select" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}><option>low</option><option>medium</option><option>high</option><option>critical</option></select></Field>
              <Field label="Description" span2><textarea className="biz-textarea" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="What is this business accountable for?" /></Field>
            </div>
            <div className="biz-form-actions">
              <button type="button" className="biz-btn" onClick={() => setShowNew(false)}>Cancel</button>
              <button type="submit" className="biz-btn biz-btn-accent" disabled={saving}><CheckCircle2 size={15} /> {saving ? "Creating…" : "Create project"}</button>
            </div>
          </form>
        </Modal>
      ) : null}
    </>
  );
}
