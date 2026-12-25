"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { bizFetch, fmtDate, initials } from "@/components/business/api";
import { useBizData } from "@/components/business/use-biz-data";
import { EmptyState, Field, Modal, StatusPill } from "@/components/business/ui";

export function PeopleClient({ isSuperAdmin }: { isSuperAdmin: boolean }) {
  const users = useBizData<any[]>("/api/business/users");
  const positions = useBizData<any[]>("/api/business/positions");
  const projects = useBizData<any[]>("/api/business/projects").data;

  const [tab, setTab] = useState<"users" | "positions" | "assignments">("users");
  const [modal, setModal] = useState<"" | "user" | "position">("");
  const [form, setForm] = useState<any>({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const flash = (text: string) => { setMsg(text); setTimeout(() => setMsg(""), 3000); };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFormError("");
    try {
      const url = modal === "user" ? "/api/business/users" : "/api/business/positions";
      await bizFetch(url, { method: "POST", body: JSON.stringify(form) });
      setModal("");
      setForm({});
      users.refresh();
      positions.refresh();
      flash(modal === "user" ? "User created" : "Position created");
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  async function updateUser(id: string, patch: Record<string, unknown>) {
    try {
      await bizFetch(`/api/business/users/${id}`, { method: "PATCH", body: JSON.stringify(patch) });
      users.refresh();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Update failed");
    }
  }

  const assignments = (projects ?? []).flatMap((p) =>
    (p.members ?? []).map((m: any) => ({ ...m, projectName: p.name, projectId: p._id }))
  );

  return (
    <>
      {msg ? <div className="biz-alert success">{msg}</div> : null}
      {formError && !modal ? <div className="biz-alert error">{formError}</div> : null}
      <div className="biz-toolbar">
        <div className="biz-tabs">
          <button className={tab === "users" ? "active" : ""} onClick={() => setTab("users")}>Business users</button>
          <button className={tab === "positions" ? "active" : ""} onClick={() => setTab("positions")}>Positions library</button>
          <button className={tab === "assignments" ? "active" : ""} onClick={() => setTab("assignments")}>Project assignments</button>
        </div>
        <div className="biz-filters">
          {isSuperAdmin ? (
            <button className="biz-btn biz-btn-accent" onClick={() => { setForm(tab === "positions" ? {} : { globalRole: "member" }); setModal(tab === "positions" ? "position" : "user"); }}>
              <Plus size={15} /> {tab === "positions" ? "New position" : "New user"}
            </button>
          ) : null}
        </div>
      </div>

      {tab === "users" ? (
        <div className="biz-card">
          {users.loading ? <div className="biz-empty">Loading users…</div> : users.error ? <div className="biz-alert error">{users.error}</div> : (users.data ?? []).length === 0 ? (
            <EmptyState title="No users" description="Super Admin can create business accounts." />
          ) : (
            <div className="biz-table-wrap">
              <table className="biz-table">
                <thead><tr><th>Person</th><th>Title</th><th>Global role</th><th>Status</th><th>Last login</th>{isSuperAdmin ? <th>Action</th> : null}</tr></thead>
                <tbody>
                  {(users.data ?? []).map((u) => (
                    <tr key={u._id}>
                      <td><div style={{ display: "flex", alignItems: "center", gap: 10 }}><div className="biz-avatar">{initials(u.name)}</div><div><div className="primary">{u.name}</div><div className="biz-item-sub">{u.email}</div></div></div></td>
                      <td>{u.title || "—"}</td>
                      <td>{u.globalRole === "super_admin" ? <span className="biz-pill good">Super Admin</span> : <span className="biz-pill neutral">Member</span>}</td>
                      <td><StatusPill status={u.status} /></td>
                      <td>{fmtDate(u.lastLoginAt)}</td>
                      {isSuperAdmin ? (
                        <td><button className="biz-btn" style={{ padding: "5px 10px" }} onClick={() => updateUser(u._id, { status: u.status === "active" ? "suspended" : "active" })}>{u.status === "active" ? "Suspend" : "Activate"}</button></td>
                      ) : null}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : null}

      {tab === "positions" ? (
        <div className="biz-grid-3">
          {positions.loading ? <div className="biz-card biz-card-pad">Loading positions…</div> : (positions.data ?? []).map((pos) => (
            <div className="biz-card biz-card-pad" key={pos._id}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                <div className="biz-card-title">{pos.name}</div>
                {pos.isSystem ? <span className="biz-pill neutral">Default</span> : <span className="biz-pill info">Custom</span>}
              </div>
              <div className="biz-item-sub">{pos.description || "Reusable position for project assignments."}</div>
            </div>
          ))}
        </div>
      ) : null}

      {tab === "assignments" ? (
        <div className="biz-card">
          {assignments.length === 0 ? <EmptyState title="No assignments" description="Assign users to projects from any project workspace." /> : (
            <div className="biz-table-wrap">
              <table className="biz-table">
                <thead><tr><th>Person</th><th>Project</th><th>Position</th><th>Permission</th><th>Joined</th></tr></thead>
                <tbody>
                  {assignments.map((m) => {
                    const u = (users.data ?? []).find((x) => x._id === m.userId);
                    return (
                      <tr key={m._id}>
                        <td className="primary">{u?.name ?? m.userId}</td>
                        <td>{m.projectName}</td>
                        <td><span className="biz-pill info">{m.positionName || "—"}</span></td>
                        <td><StatusPill status={m.projectRole} /></td>
                        <td>{fmtDate(m.joinedAt)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : null}

      {modal ? (
        <Modal title={modal === "user" ? "Create business user" : "Create position"} onClose={() => { setModal(""); setFormError(""); }}>
          {formError ? <div className="biz-alert error">{formError}</div> : null}
          <form onSubmit={submit}>
            <div className="biz-form-grid">
              {modal === "user" ? (
                <>
                  <Field label="Full name"><input className="biz-input" value={form.name || ""} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></Field>
                  <Field label="Title"><input className="biz-input" value={form.title || ""} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. CTO" /></Field>
                  <Field label="Email" span2><input className="biz-input" type="email" value={form.email || ""} onChange={(e) => setForm({ ...form, email: e.target.value })} required /></Field>
                  <Field label="Initial password" span2><input className="biz-input" type="password" value={form.password || ""} onChange={(e) => setForm({ ...form, password: e.target.value })} required minLength={8} placeholder="At least 8 characters" /></Field>
                  <Field label="Global role"><select className="biz-select" value={form.globalRole || "member"} onChange={(e) => setForm({ ...form, globalRole: e.target.value })}><option value="member">Member</option><option value="super_admin">Super Admin</option></select></Field>
                </>
              ) : (
                <>
                  <Field label="Position name" span2><input className="biz-input" value={form.name || ""} onChange={(e) => setForm({ ...form, name: e.target.value })} required placeholder="e.g. Growth Lead" /></Field>
                  <Field label="Description" span2><textarea className="biz-textarea" value={form.description || ""} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
                </>
              )}
            </div>
            <div className="biz-form-actions">
              <button type="button" className="biz-btn" onClick={() => setModal("")}>Cancel</button>
              <button className="biz-btn biz-btn-accent" disabled={saving}>{saving ? "Saving…" : "Create"}</button>
            </div>
          </form>
        </Modal>
      ) : null}
    </>
  );
}
