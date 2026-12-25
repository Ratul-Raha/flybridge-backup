"use client";

import { useState } from "react";
import { Plus, Target, Trash2, UserPlus } from "lucide-react";
import { bizFetch, fmtDate, initials } from "@/components/business/api";
import { useBizData } from "@/components/business/use-biz-data";
import { EmptyState, Field, Modal, ProgressBar, StatusPill } from "@/components/business/ui";

export function ProjectDetailClient({ projectId }: { projectId: string }) {
  const { data, loading, error, refresh } = useBizData<any>(`/api/business/projects/${projectId}`);
  const users = useBizData<any[]>("/api/business/users").data;
  const positions = useBizData<any[]>("/api/business/positions").data;

  const [modal, setModal] = useState<"" | "task" | "kpi" | "entry" | "member">("");
  const [form, setForm] = useState<any>({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");

  const flash = (text: string) => {
    setMsg(text);
    setTimeout(() => setMsg(""), 3000);
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFormError("");
    try {
      if (modal === "task") {
        await bizFetch("/api/business/tasks", {
          method: "POST",
          body: JSON.stringify({ ...form, projectId }),
        });
        flash("Task created");
      } else if (modal === "kpi") {
        await bizFetch("/api/business/kpis", {
          method: "POST",
          body: JSON.stringify({ ...form, projectId, targetValue: Number(form.targetValue) }),
        });
        flash("KPI created");
      } else if (modal === "entry") {
        await bizFetch("/api/business/kpi-entries", {
          method: "POST",
          body: JSON.stringify({ ...form, actualValue: Number(form.actualValue) }),
        });
        flash("Check-in recorded");
      } else if (modal === "member") {
        await bizFetch(`/api/business/projects/${projectId}/members`, {
          method: "POST",
          body: JSON.stringify(form),
        });
        flash("Member assigned");
      }
      setModal("");
      setForm({});
      refresh();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  async function quickUpdateTask(taskId: string, patch: Record<string, unknown>) {
    try {
      await bizFetch(`/api/business/tasks/${taskId}`, { method: "PATCH", body: JSON.stringify(patch) });
      refresh();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Update failed");
    }
  }

  async function removeMember(memberId: string) {
    try {
      await bizFetch(`/api/business/projects/${projectId}/members/${memberId}`, { method: "DELETE" });
      refresh();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not remove member");
    }
  }

  if (loading) return <div className="biz-card biz-card-pad"><div className="biz-empty">Loading project workspace…</div></div>;
  if (error) return <div className="biz-alert error">{error}</div>;
  if (!data) return null;

  const p = data.project;
  const s = data.stats;
  const taskList = (data.recentTasks ?? []).filter((t: any) => t.status !== "done" && t.status !== "cancelled");

  return (
    <>
      {msg ? <div className="biz-alert success">{msg}</div> : null}
      {formError && !modal ? <div className="biz-alert error">{formError}</div> : null}

      <div className="biz-card biz-card-pad" style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 20, flexWrap: "wrap" }}>
        <div style={{ display: "flex", gap: 14, alignItems: "flex-start" }}>
          <span style={{ width: 6, height: 54, borderRadius: 4, background: p.color || "var(--biz-accent)" }} />
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <h2 className="biz-page-title" style={{ fontSize: 23 }}>{p.name}</h2>
              <StatusPill status={p.status} />
              <StatusPill status={p.priority} />
            </div>
            <div className="biz-page-sub" style={{ marginTop: 6 }}>{p.code ? `${p.code} · ` : ""}{p.description || "No description yet"}</div>
            <div className="biz-item-sub" style={{ marginTop: 8 }}>Due {fmtDate(p.dueDate)} · Updated {fmtDate(p.updatedAt)}</div>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <button className="biz-btn" onClick={() => { setForm({ periodLabel: new Date().toISOString().slice(0, 7) }); setModal("entry"); }}><Target size={14} /> Record KPI</button>
          <button className="biz-btn biz-btn-accent" onClick={() => { setForm({ priority: "medium", status: "todo" }); setModal("task"); }}><Plus size={15} /> New task</button>
        </div>
      </div>

      <div className="biz-grid-4">
        <div className="biz-card biz-card-pad"><div className="biz-stat-label">Health score</div><div className="biz-stat-value">{s.healthScore}%</div><div className="biz-stat-meta">KPI-weighted with overdue drag</div></div>
        <div className="biz-card biz-card-pad"><div className="biz-stat-label">Open tasks</div><div className="biz-stat-value">{s.openTasks}</div><div className="biz-stat-meta">{s.completedTasks} completed · {s.comments} comments</div></div>
        <div className="biz-card biz-card-pad"><div className="biz-stat-label">Overdue</div><div className="biz-stat-value" style={{ color: s.overdueTasks ? "var(--biz-danger)" : undefined }}>{s.overdueTasks}</div><div className="biz-stat-meta">{s.overdueTasks ? "Requires attention" : "On schedule"}</div></div>
        <div className="biz-card biz-card-pad"><div className="biz-stat-label">Active KPIs</div><div className="biz-stat-value">{s.kpiCount}</div><div className="biz-stat-meta">{s.memberCount} assigned members</div></div>
      </div>

      <div className="biz-grid-2">
        <div className="biz-card biz-card-pad">
          <div className="biz-card-head">
            <div><div className="biz-card-title">Active tasks</div><div className="biz-card-desc">Update status or progress inline</div></div>
            <button className="biz-btn" style={{ padding: "6px 10px" }} onClick={() => { setForm({ priority: "medium", status: "todo" }); setModal("task"); }}><Plus size={14} /> Task</button>
          </div>
          {taskList.length === 0 ? <EmptyState title="No active tasks" description="Create a task to start tracking progress." /> : (
            <div className="biz-table-wrap">
              <table className="biz-table">
                <thead><tr><th>Task</th><th>Priority</th><th>Status</th><th>Progress</th><th>Due</th></tr></thead>
                <tbody>
                  {taskList.map((t: any) => (
                    <tr key={t._id}>
                      <td><div className="primary">{t.title}</div><div className="biz-item-sub">{t.assigneeUserId ? "Assigned" : "Unassigned"}</div></td>
                      <td><StatusPill status={t.priority} /></td>
                      <td>
                        <select className="biz-select" style={{ padding: "5px 8px", fontSize: 11.5, width: 130 }} value={t.status} onChange={(e) => quickUpdateTask(t._id, { status: e.target.value })}>
                          {["todo", "in_progress", "blocked", "review", "done", "cancelled"].map((x) => <option key={x} value={x}>{x.replace(/_/g, " ")}</option>)}
                        </select>
                      </td>
                      <td style={{ width: 150 }}><ProgressBar value={t.progressPercent} warn={t.status === "blocked"} /></td>
                      <td>{fmtDate(t.dueDate)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="biz-card biz-card-pad">
          <div className="biz-card-head">
            <div><div className="biz-card-title">KPI scorecard</div><div className="biz-card-desc">Latest actuals vs. target</div></div>
            <button className="biz-btn" style={{ padding: "6px 10px" }} onClick={() => { setForm({ direction: "higher_is_better", cadence: "monthly", unit: "count" }); setModal("kpi"); }}><Plus size={14} /> KPI</button>
          </div>
          {data.kpiCards.length === 0 ? <EmptyState title="No KPIs defined" description="Add a measurable KPI for this project." /> : (
            <div className="biz-kpi-list">
              {data.kpiCards.map((k: any) => (
                <div key={k.id}>
                  <div className="biz-kpi-row">
                    <div>
                      <div className="biz-kpi-name">{k.title}</div>
                      <div className="biz-kpi-sub">{k.actualValue ?? "—"} / {k.targetValue} {k.unit} · {k.periodLabel || "No check-in"}</div>
                    </div>
                    <StatusPill status={k.status} />
                  </div>
                  <div style={{ marginTop: 8 }}><ProgressBar value={k.progressPercent} warn={k.status === "off_track" || k.status === "at_risk"} /></div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="biz-grid-2">
        <div className="biz-card biz-card-pad">
          <div className="biz-card-head">
            <div><div className="biz-card-title">Team & positions</div><div className="biz-card-desc">Assign people with reusable or new positions</div></div>
            <button className="biz-btn" style={{ padding: "6px 10px" }} onClick={() => { setForm({ projectRole: "contributor" }); setModal("member"); }}><UserPlus size={14} /> Assign</button>
          </div>
          {data.members.length === 0 ? <EmptyState title="No team assigned" description="Assign an owner, CTO, marketer or custom position." /> : (
            <div className="biz-list">
              {data.members.map((m: any) => {
                const user = (users ?? []).find((u) => u._id === m.userId);
                return (
                  <div className="biz-list-item" key={m.id}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <div className="biz-avatar">{initials(user?.name || m.positionName)}</div>
                      <div>
                        <div className="biz-item-title">{user?.name || m.userId}</div>
                        <div className="biz-item-sub">{user?.email || ""}</div>
                      </div>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <span className="biz-pill info">{m.positionName || "Unassigned position"}</span>
                      <StatusPill status={m.projectRole} />
                      <button className="biz-icon-btn" title="Remove member" onClick={() => removeMember(m.id)}><Trash2 size={13} /></button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="biz-card biz-card-pad">
          <div className="biz-card-head"><div><div className="biz-card-title">Quarterly goals</div><div className="biz-card-desc">Goals linked to this project</div></div></div>
          {data.goals.length === 0 ? <EmptyState title="No goals yet" description="Define quarterly goals from the Goals & KPIs page." /> : (
            <div className="biz-list">
              {data.goals.map((g: any) => (
                <div className="biz-list-item" key={g.id}>
                  <div style={{ flex: 1 }}>
                    <div className="biz-item-title">{g.title}</div>
                    <div className="biz-item-sub">{g.quarter}</div>
                  </div>
                  <div style={{ width: 110 }}><ProgressBar value={g.progressPercent} /></div>
                  <StatusPill status={g.status} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {modal ? (
        <Modal
          title={modal === "task" ? "New task" : modal === "kpi" ? "New KPI" : modal === "entry" ? "Record KPI check-in" : "Assign project member"}
          onClose={() => { setModal(""); setFormError(""); }}
        >
          {formError ? <div className="biz-alert error">{formError}</div> : null}
          <form onSubmit={submit}>
            <div className="biz-form-grid">
              {modal === "task" ? (
                <>
                  <Field label="Title" span2><input className="biz-input" value={form.title || ""} onChange={(e) => setForm({ ...form, title: e.target.value })} required /></Field>
                  <Field label="Description" span2><textarea className="biz-textarea" value={form.description || ""} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
                  <Field label="Assignee"><select className="biz-select" value={form.assigneeUserId || ""} onChange={(e) => setForm({ ...form, assigneeUserId: e.target.value || null })}><option value="">Unassigned</option>{(users ?? []).map((u) => <option key={u._id} value={u._id}>{u.name}</option>)}</select></Field>
                  <Field label="Priority"><select className="biz-select" value={form.priority || "medium"} onChange={(e) => setForm({ ...form, priority: e.target.value })}><option>low</option><option>medium</option><option>high</option><option>urgent</option></select></Field>
                  <Field label="Due date"><input className="biz-input" type="date" value={form.dueDate || ""} onChange={(e) => setForm({ ...form, dueDate: e.target.value || null })} /></Field>
                  <Field label="Progress %"><input className="biz-input" type="number" min="0" max="100" value={form.progressPercent || 0} onChange={(e) => setForm({ ...form, progressPercent: Number(e.target.value) })} /></Field>
                </>
              ) : null}
              {modal === "kpi" ? (
                <>
                  <Field label="KPI title" span2><input className="biz-input" value={form.title || ""} onChange={(e) => setForm({ ...form, title: e.target.value })} required /></Field>
                  <Field label="Target value"><input className="biz-input" type="number" step="any" value={form.targetValue ?? ""} onChange={(e) => setForm({ ...form, targetValue: e.target.value })} required /></Field>
                  <Field label="Unit"><input className="biz-input" value={form.unit || "count"} onChange={(e) => setForm({ ...form, unit: e.target.value })} /></Field>
                  <Field label="Direction"><select className="biz-select" value={form.direction || "higher_is_better"} onChange={(e) => setForm({ ...form, direction: e.target.value })}><option value="higher_is_better">Higher is better</option><option value="lower_is_better">Lower is better</option><option value="target_exact">Exact target</option></select></Field>
                  <Field label="Cadence"><select className="biz-select" value={form.cadence || "monthly"} onChange={(e) => setForm({ ...form, cadence: e.target.value })}><option>daily</option><option>weekly</option><option>monthly</option><option>quarterly</option></select></Field>
                  <Field label="Owner"><select className="biz-select" value={form.ownerUserId || ""} onChange={(e) => setForm({ ...form, ownerUserId: e.target.value || null })}><option value="">Anyone</option>{(users ?? []).map((u) => <option key={u._id} value={u._id}>{u.name}</option>)}</select></Field>
                </>
              ) : null}
              {modal === "entry" ? (
                <>
                  <Field label="KPI" span2><select className="biz-select" value={form.kpiId || ""} onChange={(e) => setForm({ ...form, kpiId: e.target.value })} required><option value="">Select KPI</option>{data.kpiCards.map((k: any) => <option key={k.id} value={k.id}>{k.title} (target {k.targetValue} {k.unit})</option>)}</select></Field>
                  <Field label="Actual value"><input className="biz-input" type="number" step="any" value={form.actualValue ?? ""} onChange={(e) => setForm({ ...form, actualValue: e.target.value })} required /></Field>
                  <Field label="Period label"><input className="biz-input" value={form.periodLabel || ""} onChange={(e) => setForm({ ...form, periodLabel: e.target.value })} placeholder="2026-12 or 2026-Q4" required /></Field>
                  <Field label="Note" span2><textarea className="biz-textarea" value={form.note || ""} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="Context or evidence for this number" /></Field>
                </>
              ) : null}
              {modal === "member" ? (
                <>
                  <Field label="User" span2><select className="biz-select" value={form.userId || ""} onChange={(e) => setForm({ ...form, userId: e.target.value })} required><option value="">Select user</option>{(users ?? []).map((u) => <option key={u._id} value={u._id}>{u.name} · {u.email}</option>)}</select></Field>
                  <Field label="Position (reuse)"><select className="biz-select" value={form.positionId || ""} onChange={(e) => setForm({ ...form, positionId: e.target.value, positionName: "" })}><option value="">Choose existing…</option>{(positions ?? []).map((pos) => <option key={pos._id} value={pos._id}>{pos.name}</option>)}</select></Field>
                  <Field label="Or create new position"><input className="biz-input" value={form.positionName || ""} onChange={(e) => setForm({ ...form, positionName: e.target.value, positionId: "" })} placeholder="e.g. Growth Lead" /></Field>
                  <Field label="Project permission"><select className="biz-select" value={form.projectRole || "contributor"} onChange={(e) => setForm({ ...form, projectRole: e.target.value })}><option value="project_owner">Project Owner</option><option value="project_lead">Project Lead</option><option value="contributor">Contributor</option><option value="viewer">Viewer</option></select></Field>
                  <Field label="Primary owner"><select className="biz-select" value={form.isPrimaryOwner ? "yes" : "no"} onChange={(e) => setForm({ ...form, isPrimaryOwner: e.target.value === "yes" })}><option value="no">No</option><option value="yes">Yes</option></select></Field>
                </>
              ) : null}
            </div>
            <div className="biz-form-actions">
              <button type="button" className="biz-btn" onClick={() => setModal("")}>Cancel</button>
              <button className="biz-btn biz-btn-accent" disabled={saving}>{saving ? "Saving…" : "Save"}</button>
            </div>
          </form>
        </Modal>
      ) : null}
    </>
  );
}
