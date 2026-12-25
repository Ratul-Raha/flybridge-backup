"use client";

import { useMemo, useState } from "react";
import { MessageSquare, Plus, Search } from "lucide-react";
import { bizFetch, fmtDate, initials, isOverdue } from "@/components/business/api";
import { useBizData } from "@/components/business/use-biz-data";
import { EmptyState, Field, Modal, ProgressBar, StatusPill } from "@/components/business/ui";

export function TasksClient({ actorUserId }: { actorUserId: string }) {
  const tasks = useBizData<any[]>("/api/business/tasks");
  const projects = useBizData<any[]>("/api/business/projects").data;
  const users = useBizData<any[]>("/api/business/users").data;

  const [status, setStatus] = useState("all");
  const [priority, setPriority] = useState("all");
  const [assignee, setAssignee] = useState("all");
  const [q, setQ] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [form, setForm] = useState<any>({ status: "todo", priority: "medium" });
  const [comment, setComment] = useState("");
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  // Only fetch detail when a task is selected; refresh both detail and list after edits.
  const detail = useBizData<any>(selected ? `/api/business/tasks/${selected}` : null);
  const refreshDetail = detail.refresh;
  const effectiveDetail = selected ? detail : { data: null };

  const filtered = useMemo(() => {
    const list = Array.isArray(tasks.data) ? tasks.data : [];
    return list.filter((t) => {
      if (status === "overdue" && !(isOverdue(t.dueDate) && t.status !== "done" && t.status !== "cancelled")) return false;
      else if (status !== "all" && status !== "overdue" && t.status !== status) return false;
      if (priority !== "all" && t.priority !== priority) return false;
      if (assignee === "me" && t.assigneeUserId !== actorUserId) return false;
      if (assignee !== "all" && assignee !== "me" && t.assigneeUserId !== assignee) return false;
      if (q && !`${t.title} ${t.description || ""}`.toLowerCase().includes(q.toLowerCase())) return false;
      return true;
    });
  }, [tasks.data, status, priority, assignee, q]);

  async function createTask(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFormError("");
    try {
      await bizFetch("/api/business/tasks", {
        method: "POST",
        body: JSON.stringify({ ...form, dueDate: form.dueDate || null, assigneeUserId: form.assigneeUserId || null }),
      });
      setShowNew(false);
      setForm({ status: "todo", priority: "medium" });
      tasks.refresh();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Create failed");
    } finally {
      setSaving(false);
    }
  }

  async function updateSelected(patch: Record<string, unknown>) {
    if (!selected) return;
    try {
      await bizFetch(`/api/business/tasks/${selected}`, { method: "PATCH", body: JSON.stringify(patch) });
      refreshDetail();
      tasks.refresh();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Update failed");
    }
  }

  async function postComment(e: React.FormEvent) {
    e.preventDefault();
    if (!selected || !comment.trim()) return;
    try {
      await bizFetch(`/api/business/tasks/${selected}/comments`, {
        method: "POST",
        body: JSON.stringify({ body: comment.trim() }),
      });
      setComment("");
      refreshDetail();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Comment failed");
    }
  }

  const projectName = (id: string) => (projects ?? []).find((p) => p._id === id)?.name ?? "Project";

  return (
    <>
      <div className="biz-toolbar">
        <div className="biz-filters">
          <div className="biz-tabs">
            {["all", "todo", "in_progress", "blocked", "review", "done", "overdue"].map((s) => (
              <button key={s} className={status === s ? "active" : ""} onClick={() => setStatus(s)}>{s.replace(/_/g, " ")}</button>
            ))}
          </div>
          <select className="biz-select" style={{ width: 130 }} value={priority} onChange={(e) => setPriority(e.target.value)}>
            <option value="all">All priorities</option>
            {["low", "medium", "high", "urgent"].map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
          <select className="biz-select" style={{ width: 160 }} value={assignee} onChange={(e) => setAssignee(e.target.value)}>
            <option value="all">All assignees</option>
            <option value="me">Assigned to me</option>
            {(users ?? []).map((u) => <option key={u._id} value={u._id}>{u.name}</option>)}
          </select>
          <div className="biz-search"><Search size={14} /><input className="biz-input" placeholder="Search tasks…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        </div>
        <button className="biz-btn biz-btn-accent" onClick={() => { setForm({ status: "todo", priority: "medium", projectId: projects?.[0]?._id || "" }); setShowNew(true); }}><Plus size={15} /> New task</button>
      </div>

      <div className="biz-card">
        {tasks.loading ? <div className="biz-empty">Loading tasks…</div> : tasks.error ? <div className="biz-alert error">{tasks.error}</div> : filtered.length === 0 ? (
          <EmptyState title="No matching tasks" description="Adjust filters or create a task." />
        ) : (
          <div className="biz-table-wrap">
            <table className="biz-table">
              <thead><tr><th>Task</th><th>Project</th><th>Assignee</th><th>Priority</th><th>Status</th><th>Progress</th><th>Due</th></tr></thead>
              <tbody>
                {filtered.map((t) => {
                  const u = (users ?? []).find((x) => x._id === t.assigneeUserId);
                  return (
                    <tr key={t._id} style={{ cursor: "pointer" }} onClick={() => setSelected(t._id)}>
                      <td>
                        <div className="primary">{t.title}</div>
                        {t.lastCommentAt ? <div className="biz-item-sub"><MessageSquare size={10} style={{ verticalAlign: "middle" }} /> Has comments</div> : null}
                      </td>
                      <td>{projectName(t.projectId)}</td>
                      <td>{u ? <div style={{ display: "flex", alignItems: "center", gap: 7 }}><div className="biz-avatar" style={{ width: 24, height: 24, fontSize: 9 }}>{initials(u.name)}</div>{u.name}</div> : <span className="biz-item-sub">Unassigned</span>}</td>
                      <td><StatusPill status={t.priority} /></td>
                      <td><StatusPill status={t.status} /></td>
                      <td style={{ width: 140 }}><ProgressBar value={t.progressPercent} warn={t.status === "blocked"} /></td>
                      <td style={{ color: isOverdue(t.dueDate) && t.status !== "done" ? "var(--biz-danger)" : undefined }}>{fmtDate(t.dueDate)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showNew ? (
        <Modal title="Create task" onClose={() => setShowNew(false)}>
          {formError ? <div className="biz-alert error">{formError}</div> : null}
          <form onSubmit={createTask}>
            <div className="biz-form-grid">
              <Field label="Project" span2><select className="biz-select" value={form.projectId || ""} onChange={(e) => setForm({ ...form, projectId: e.target.value })} required><option value="">Select project</option>{(projects ?? []).map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}</select></Field>
              <Field label="Title" span2><input className="biz-input" value={form.title || ""} onChange={(e) => setForm({ ...form, title: e.target.value })} required /></Field>
              <Field label="Description" span2><textarea className="biz-textarea" value={form.description || ""} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Use @name to mention teammates" /></Field>
              <Field label="Assignee"><select className="biz-select" value={form.assigneeUserId || ""} onChange={(e) => setForm({ ...form, assigneeUserId: e.target.value })}><option value="">Unassigned</option>{(users ?? []).map((u) => <option key={u._id} value={u._id}>{u.name}</option>)}</select></Field>
              <Field label="Priority"><select className="biz-select" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}><option>low</option><option>medium</option><option>high</option><option>urgent</option></select></Field>
              <Field label="Due date"><input className="biz-input" type="date" value={form.dueDate || ""} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} /></Field>
              <Field label="Progress %"><input className="biz-input" type="number" min="0" max="100" value={form.progressPercent || 0} onChange={(e) => setForm({ ...form, progressPercent: Number(e.target.value) })} /></Field>
            </div>
            <div className="biz-form-actions">
              <button type="button" className="biz-btn" onClick={() => setShowNew(false)}>Cancel</button>
              <button className="biz-btn biz-btn-accent" disabled={saving}>{saving ? "Creating…" : "Create task"}</button>
            </div>
          </form>
        </Modal>
      ) : null}

      {selected && effectiveDetail.data ? (
        <Modal title={effectiveDetail.data.task.title} onClose={() => { setSelected(null); setFormError(""); }}>
          {formError ? <div className="biz-alert error">{formError}</div> : null}
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14 }}>
            <StatusPill status={effectiveDetail.data.task.status} />
            <StatusPill status={effectiveDetail.data.task.priority} />
            <span className="biz-pill neutral">Due {fmtDate(effectiveDetail.data.task.dueDate)}</span>
          </div>
          {effectiveDetail.data.task.description ? <p className="biz-item-sub" style={{ fontSize: 13, lineHeight: 1.6, marginBottom: 16 }}>{effectiveDetail.data.task.description}</p> : null}
          <div className="biz-form-grid" style={{ marginBottom: 18 }}>
            <Field label="Status"><select className="biz-select" value={effectiveDetail.data.task.status} onChange={(e) => updateSelected({ status: e.target.value })}>{["todo", "in_progress", "blocked", "review", "done", "cancelled"].map((s) => <option key={s}>{s}</option>)}</select></Field>
            <Field label="Progress %"><input className="biz-input" type="number" min="0" max="100" value={effectiveDetail.data.task.progressPercent} onChange={(e) => updateSelected({ progressPercent: Number(e.target.value) })} /></Field>
            <Field label="Assignee"><select className="biz-select" value={effectiveDetail.data.task.assigneeUserId || ""} onChange={(e) => updateSelected({ assigneeUserId: e.target.value || null })}><option value="">Unassigned</option>{(users ?? []).map((u) => <option key={u._id} value={u._id}>{u.name}</option>)}</select></Field>
            <Field label="Due date"><input className="biz-input" type="date" value={effectiveDetail.data.task.dueDate ? new Date(effectiveDetail.data.task.dueDate).toISOString().slice(0, 10) : ""} onChange={(e) => updateSelected({ dueDate: e.target.value || null })} /></Field>
          </div>
          <div className="biz-card-title" style={{ marginBottom: 10 }}>Comments & @mentions</div>
          <div className="biz-list" style={{ marginBottom: 14, maxHeight: 220, overflowY: "auto" }}>
            {effectiveDetail.data.comments.length === 0 ? <div className="biz-item-sub">No comments yet.</div> : effectiveDetail.data.comments.map((c: any) => {
              const u = (users ?? []).find((x) => x._id === c.authorUserId);
              return (
                <div className="biz-list-item" key={c._id} style={{ alignItems: "flex-start" }}>
                  <div className="biz-avatar" style={{ width: 26, height: 26, fontSize: 10 }}>{initials(u?.name || "U")}</div>
                  <div style={{ flex: 1 }}>
                    <div className="biz-item-title">{u?.name || "Team member"} <span className="biz-item-sub">· {fmtDate(c.createdAt)}</span></div>
                    <div className="biz-item-sub" style={{ color: "var(--biz-text)", fontSize: 12.5, marginTop: 4 }}>{c.body}</div>
                  </div>
                </div>
              );
            })}
          </div>
          <form onSubmit={postComment} style={{ display: "flex", gap: 8 }}>
            <input className="biz-input" placeholder="Write a comment… use @Goutom to mention" value={comment} onChange={(e) => setComment(e.target.value)} />
            <button className="biz-btn biz-btn-accent" type="submit">Post</button>
          </form>
        </Modal>
      ) : null}
    </>
  );
}
