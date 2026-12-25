"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Plus, Search } from "lucide-react";
import { bizFetch, fmtDate, initials } from "@/components/business/api";
import { useBizData } from "@/components/business/use-biz-data";
import { EmptyState, Field, Modal, StatusPill } from "@/components/business/ui";

export function ProjectsClient() {
  const { data, loading, error, refresh } = useBizData<any[]>("/api/business/projects");
  const [status, setStatus] = useState("all");
  const [q, setQ] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [form, setForm] = useState({ name: "", code: "", description: "", priority: "medium", ownerUserId: "" });
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const projects = useMemo(() => {
    const list = Array.isArray(data) ? data : [];
    return list.filter((p) => {
      if (status !== "all" && p.status !== status) return false;
      if (q && !`${p.name} ${p.code || ""} ${p.description || ""}`.toLowerCase().includes(q.toLowerCase())) return false;
      return true;
    });
  }, [data, status, q]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFormError("");
    try {
      await bizFetch("/api/business/projects", {
        method: "POST",
        body: JSON.stringify({ ...form, ownerUserId: form.ownerUserId || undefined }),
      });
      setShowNew(false);
      setForm({ name: "", code: "", description: "", priority: "medium", ownerUserId: "" });
      refresh();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Create failed");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <div className="biz-toolbar">
        <div className="biz-filters">
          <div className="biz-tabs">
            {["all", "active", "planning", "on_hold", "completed", "archived"].map((s) => (
              <button key={s} className={status === s ? "active" : ""} onClick={() => setStatus(s)}>
                {s === "all" ? "All" : s.replace(/_/g, " ")}
              </button>
            ))}
          </div>
          <div className="biz-search">
            <Search size={14} />
            <input className="biz-input" placeholder="Search projects…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
        </div>
        <button className="biz-btn biz-btn-accent" onClick={() => setShowNew(true)}><Plus size={15} /> New project</button>
      </div>

      <div className="biz-card">
        {loading ? <div className="biz-empty">Loading projects…</div> : error ? <div className="biz-alert error">{error}</div> : projects.length === 0 ? (
          <EmptyState title="No matching projects" description="Create a project or adjust your filters." />
        ) : (
          <div className="biz-table-wrap">
            <table className="biz-table">
              <thead><tr><th>Project</th><th>Status</th><th>Priority</th><th>Team</th><th>Due date</th><th>Updated</th></tr></thead>
              <tbody>
                {projects.map((p) => {
                  const users = (p.members ?? [])
                    .map((m: any) => m.positionName || m.projectRole)
                    .filter(Boolean);
                  return (
                    <tr key={p._id}>
                      <td>
                        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                          <span style={{ width: 8, height: 28, borderRadius: 4, background: p.color || "var(--biz-accent)" }} />
                          <div>
                            <Link className="biz-row-link" href={`/business/projects/${p._id}`}>{p.name}</Link>
                            <div className="biz-item-sub">{p.code || "—"} {p.description ? `· ${p.description.slice(0, 70)}` : ""}</div>
                          </div>
                        </div>
                      </td>
                      <td><StatusPill status={p.status} /></td>
                      <td><StatusPill status={p.priority} /></td>
                      <td>
                        <div className="biz-avatar-stack">
                          {(p.members ?? []).slice(0, 4).map((m: any) => (
                            <div className="biz-avatar" key={m._id} title={m.positionName || m.projectRole}>{initials(m.positionName || m.projectRole)}</div>
                          ))}
                          {(p.members ?? []).length === 0 ? <span className="biz-item-sub">Unassigned</span> : null}
                        </div>
                        <div className="biz-item-sub">{users.length} position{users.length === 1 ? "" : "s"}</div>
                      </td>
                      <td>{fmtDate(p.dueDate)}</td>
                      <td>{fmtDate(p.updatedAt)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showNew ? (
        <Modal title="Create project" onClose={() => setShowNew(false)}>
          {formError ? <div className="biz-alert error">{formError}</div> : null}
          <form onSubmit={create}>
            <div className="biz-form-grid">
              <Field label="Project name" span2><input className="biz-input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required placeholder="e.g. FlyBridge SEO" /></Field>
              <Field label="Short code"><input className="biz-input" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="FBSEO" /></Field>
              <Field label="Priority"><select className="biz-select" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}><option>low</option><option>medium</option><option>high</option><option>critical</option></select></Field>
              <Field label="Description" span2><textarea className="biz-textarea" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
            </div>
            <div className="biz-form-actions">
              <button type="button" className="biz-btn" onClick={() => setShowNew(false)}>Cancel</button>
              <button className="biz-btn biz-btn-accent" disabled={saving}>{saving ? "Creating…" : "Create project"}</button>
            </div>
          </form>
        </Modal>
      ) : null}
    </>
  );
}
