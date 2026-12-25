"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { bizFetch, fmtDate } from "@/components/business/api";
import { useBizData } from "@/components/business/use-biz-data";
import { EmptyState, Field, Modal, ProgressBar, StatusPill } from "@/components/business/ui";

export function GoalsClient() {
  const goals = useBizData<any[]>("/api/business/goals");
  const kpis = useBizData<any[]>("/api/business/kpis");
  const entries = useBizData<any[]>("/api/business/kpi-entries");
  const projects = useBizData<any[]>("/api/business/projects").data;
  const users = useBizData<any[]>("/api/business/users").data;

  const [tab, setTab] = useState<"goals" | "kpis" | "checkins">("goals");
  const [quarter, setQuarter] = useState("all");
  const [modal, setModal] = useState<"" | "goal" | "kpi" | "entry">("");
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
      if (modal === "goal") {
        await bizFetch("/api/business/goals", {
          method: "POST",
          body: JSON.stringify({ ...form, projectId: form.projectId || null, ownerUserId: form.ownerUserId || null }),
        });
        flash("Goal created");
      } else if (modal === "kpi") {
        await bizFetch("/api/business/kpis", {
          method: "POST",
          body: JSON.stringify({ ...form, projectId: form.projectId || null, targetValue: Number(form.targetValue), ownerUserId: form.ownerUserId || null }),
        });
        flash("KPI created");
      } else if (modal === "entry") {
        await bizFetch("/api/business/kpi-entries", {
          method: "POST",
          body: JSON.stringify({ ...form, actualValue: Number(form.actualValue) }),
        });
        flash("Check-in recorded");
      }
      setModal("");
      setForm({});
      goals.refresh();
      kpis.refresh();
      entries.refresh();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  async function updateGoal(id: string, patch: Record<string, unknown>) {
    await bizFetch(`/api/business/goals/${id}`, { method: "PATCH", body: JSON.stringify(patch) });
    goals.refresh();
  }

  const goalList = (goals.data ?? []).filter((g) => quarter === "all" || g.quarter === quarter);
  const quarterOptions = Array.from(new Set((goals.data ?? []).map((g) => g.quarter))).sort().reverse();
  const projectName = (id?: string | null) => (projects ?? []).find((p) => p._id === id)?.name ?? "Company-wide";

  return (
    <>
      {msg ? <div className="biz-alert success">{msg}</div> : null}
      <div className="biz-toolbar">
        <div className="biz-tabs">
          <button className={tab === "goals" ? "active" : ""} onClick={() => setTab("goals")}>Quarterly goals</button>
          <button className={tab === "kpis" ? "active" : ""} onClick={() => setTab("kpis")}>KPI standards</button>
          <button className={tab === "checkins" ? "active" : ""} onClick={() => setTab("checkins")}>Check-in history</button>
        </div>
        <div className="biz-filters">
          {tab === "goals" ? (
            <select className="biz-select" style={{ width: 130 }} value={quarter} onChange={(e) => setQuarter(e.target.value)}>
              <option value="all">All quarters</option>
              {quarterOptions.map((q) => <option key={q}>{q}</option>)}
            </select>
          ) : null}
          <button className="biz-btn biz-btn-accent" onClick={() => {
            setForm(tab === "goals" ? { status: "active", quarter: new Date().toISOString().slice(0, 4) + "-Q" + (Math.floor(new Date().getMonth() / 3) + 1) } : tab === "kpis" ? { direction: "higher_is_better", cadence: "monthly", unit: "count", weight: 1 } : { periodLabel: new Date().toISOString().slice(0, 7) });
            setModal(tab === "goals" ? "goal" : tab === "kpis" ? "kpi" : "entry");
          }}>
            <Plus size={15} /> {tab === "goals" ? "New goal" : tab === "kpis" ? "New KPI" : "Record check-in"}
          </button>
        </div>
      </div>

      {tab === "goals" ? (
        <div className="biz-card">
          {goals.loading ? <div className="biz-empty">Loading goals…</div> : goalList.length === 0 ? (
            <EmptyState title="No quarterly goals" description="Set a company or project goal for the current quarter." />
          ) : (
            <div className="biz-table-wrap">
              <table className="biz-table">
                <thead><tr><th>Goal</th><th>Scope</th><th>Quarter</th><th>Owner</th><th>Progress</th><th>Status</th></tr></thead>
                <tbody>
                  {goalList.map((g) => {
                    const u = (users ?? []).find((x) => x._id === g.ownerUserId);
                    return (
                      <tr key={g._id}>
                        <td><div className="primary">{g.title}</div><div className="biz-item-sub">{g.description}</div></td>
                        <td>{projectName(g.projectId)}</td>
                        <td className="mono">{g.quarter}</td>
                        <td>{u?.name ?? "—"}</td>
                        <td style={{ width: 160 }}><ProgressBar value={g.progressPercent} /></td>
                        <td><select className="biz-select" style={{ padding: "5px 8px", fontSize: 11.5 }} value={g.status} onChange={(e) => updateGoal(g._id, { status: e.target.value })}>{["draft", "active", "completed", "missed", "cancelled"].map((s) => <option key={s}>{s}</option>)}</select></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : null}

      {tab === "kpis" ? (
        <div className="biz-card">
          {kpis.loading ? <div className="biz-empty">Loading KPIs…</div> : (kpis.data ?? []).length === 0 ? (
            <EmptyState title="No KPIs yet" description="Define a target, cadence and owner to begin measuring." />
          ) : (
            <div className="biz-table-wrap">
              <table className="biz-table">
                <thead><tr><th>KPI</th><th>Scope</th><th>Target</th><th>Latest actual</th><th>Cadence</th><th>Status</th><th>Updated</th></tr></thead>
                <tbody>
                  {(kpis.data ?? []).map((k) => (
                    <tr key={k._id}>
                      <td><div className="primary">{k.title}</div><div className="biz-item-sub">{k.category} · {k.direction.replace(/_/g, " ")}</div></td>
                      <td>{projectName(k.projectId)}</td>
                      <td className="mono">{k.targetValue} {k.unit}</td>
                      <td className="mono" style={{ color: "var(--biz-text)" }}>{k.latestEntry ? `${k.latestEntry.actualValue} ${k.unit}` : "—"}</td>
                      <td>{k.cadence}</td>
                      <td>{k.latestEntry ? <StatusPill status={k.latestEntry.status} /> : <span className="biz-pill neutral">No data</span>}</td>
                      <td>{fmtDate(k.latestEntry?.updatedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : null}

      {tab === "checkins" ? (
        <div className="biz-card">
          {entries.loading ? <div className="biz-empty">Loading check-ins…</div> : (entries.data ?? []).length === 0 ? (
            <EmptyState title="No check-ins yet" description="Record an actual value for any KPI to start tracking trends." />
          ) : (
            <div className="biz-table-wrap">
              <table className="biz-table">
                <thead><tr><th>KPI</th><th>Period</th><th>Actual</th><th>Target</th><th>Progress</th><th>Status</th><th>Note</th></tr></thead>
                <tbody>
                  {(entries.data ?? []).map((e) => {
                    const kpi = (kpis.data ?? []).find((k) => k._id === e.kpiId);
                    return (
                      <tr key={e._id}>
                        <td className="primary">{kpi?.title ?? "KPI"}</td>
                        <td className="mono">{e.periodLabel}</td>
                        <td className="mono" style={{ color: "var(--biz-text)" }}>{e.actualValue} {kpi?.unit ?? ""}</td>
                        <td className="mono">{e.targetValueSnapshot}</td>
                        <td style={{ width: 150 }}><ProgressBar value={e.progressPercent} /></td>
                        <td><StatusPill status={e.status} /></td>
                        <td>{e.note || "—"}</td>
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
        <Modal title={modal === "goal" ? "Create quarterly goal" : modal === "kpi" ? "Create KPI standard" : "Record KPI check-in"} onClose={() => { setModal(""); setFormError(""); }}>
          {formError ? <div className="biz-alert error">{formError}</div> : null}
          <form onSubmit={submit}>
            <div className="biz-form-grid">
              {modal === "goal" ? (
                <>
                  <Field label="Goal title" span2><input className="biz-input" value={form.title || ""} onChange={(e) => setForm({ ...form, title: e.target.value })} required /></Field>
                  <Field label="Description" span2><textarea className="biz-textarea" value={form.description || ""} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
                  <Field label="Quarter"><input className="biz-input" value={form.quarter || ""} onChange={(e) => setForm({ ...form, quarter: e.target.value })} placeholder="2026-Q4" required /></Field>
                  <Field label="Scope"><select className="biz-select" value={form.projectId || ""} onChange={(e) => setForm({ ...form, projectId: e.target.value })}><option value="">Company-wide</option>{(projects ?? []).map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}</select></Field>
                  <Field label="Owner"><select className="biz-select" value={form.ownerUserId || ""} onChange={(e) => setForm({ ...form, ownerUserId: e.target.value })}><option value="">Unassigned</option>{(users ?? []).map((u) => <option key={u._id} value={u._id}>{u.name}</option>)}</select></Field>
                </>
              ) : null}
              {modal === "kpi" ? (
                <>
                  <Field label="KPI title" span2><input className="biz-input" value={form.title || ""} onChange={(e) => setForm({ ...form, title: e.target.value })} required /></Field>
                  <Field label="Scope"><select className="biz-select" value={form.projectId || ""} onChange={(e) => setForm({ ...form, projectId: e.target.value })}><option value="">Company-wide standard</option>{(projects ?? []).map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}</select></Field>
                  <Field label="Category"><input className="biz-input" value={form.category || "ops"} onChange={(e) => setForm({ ...form, category: e.target.value })} /></Field>
                  <Field label="Target value"><input className="biz-input" type="number" step="any" value={form.targetValue ?? ""} onChange={(e) => setForm({ ...form, targetValue: e.target.value })} required /></Field>
                  <Field label="Unit"><input className="biz-input" value={form.unit || "count"} onChange={(e) => setForm({ ...form, unit: e.target.value })} /></Field>
                  <Field label="Direction"><select className="biz-select" value={form.direction || "higher_is_better"} onChange={(e) => setForm({ ...form, direction: e.target.value })}><option value="higher_is_better">Higher is better</option><option value="lower_is_better">Lower is better</option><option value="target_exact">Exact target</option></select></Field>
                  <Field label="Cadence"><select className="biz-select" value={form.cadence || "monthly"} onChange={(e) => setForm({ ...form, cadence: e.target.value })}><option>daily</option><option>weekly</option><option>monthly</option><option>quarterly</option></select></Field>
                  <Field label="Owner"><select className="biz-select" value={form.ownerUserId || ""} onChange={(e) => setForm({ ...form, ownerUserId: e.target.value })}><option value="">Anyone</option>{(users ?? []).map((u) => <option key={u._id} value={u._id}>{u.name}</option>)}</select></Field>
                </>
              ) : null}
              {modal === "entry" ? (
                <>
                  <Field label="KPI" span2><select className="biz-select" value={form.kpiId || ""} onChange={(e) => setForm({ ...form, kpiId: e.target.value })} required><option value="">Select KPI</option>{(kpis.data ?? []).map((k) => <option key={k._id} value={k._id}>{k.title} (target {k.targetValue} {k.unit})</option>)}</select></Field>
                  <Field label="Actual value"><input className="biz-input" type="number" step="any" value={form.actualValue ?? ""} onChange={(e) => setForm({ ...form, actualValue: e.target.value })} required /></Field>
                  <Field label="Period label"><input className="biz-input" value={form.periodLabel || ""} onChange={(e) => setForm({ ...form, periodLabel: e.target.value })} placeholder="2026-12 or 2026-Q4" required /></Field>
                  <Field label="Note" span2><textarea className="biz-textarea" value={form.note || ""} onChange={(e) => setForm({ ...form, note: e.target.value })} /></Field>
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
