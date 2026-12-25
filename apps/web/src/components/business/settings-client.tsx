"use client";

import { useState } from "react";
import { bizFetch, initials } from "@/components/business/api";
import { useBizData } from "@/components/business/use-biz-data";
import { Field } from "@/components/business/ui";
import { ThemeToggle } from "@/components/business/theme-toggle";

export function SettingsClient() {
  const me = useBizData<any>("/api/business/me");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [saving, setSaving] = useState(false);

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMsg("");
    if (newPassword !== confirmPassword) {
      setError("New passwords do not match");
      return;
    }
    setSaving(true);
    try {
      await bizFetch("/api/business/auth/change-password", {
        method: "POST",
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setMsg("Password updated");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update password");
    } finally {
      setSaving(false);
    }
  }

  const actor = me.data;
  return (
    <div className="biz-grid-2">
      <div className="biz-card biz-card-pad">
        <div className="biz-card-head">
          <div>
            <div className="biz-card-title">Your profile</div>
            <div className="biz-card-desc">Business workspace identity</div>
          </div>
        </div>
        {actor ? (
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div className="biz-avatar" style={{ width: 46, height: 46, fontSize: 16 }}>{initials(actor.name)}</div>
            <div>
              <div className="biz-item-title" style={{ fontSize: 16 }}>{actor.name}</div>
              <div className="biz-item-sub">{actor.email}</div>
              <div style={{ marginTop: 8 }}>
                <span className={actor.globalRole === "super_admin" ? "biz-pill good" : "biz-pill neutral"}>
                  {actor.globalRole === "super_admin" ? "Super Admin" : "Member"}
                </span>
              </div>
            </div>
          </div>
        ) : <div className="biz-empty">Loading profile…</div>}
        <div style={{ marginTop: 22, paddingTop: 18, borderTop: "1px solid var(--biz-border)" }}>
          <div className="biz-card-title" style={{ marginBottom: 4 }}>Appearance</div>
          <div className="biz-card-desc" style={{ marginBottom: 12 }}>Choose the executive dark or light theme. Saved per browser.</div>
          <ThemeToggle />
        </div>
      </div>

      <div className="biz-card biz-card-pad">
        <div className="biz-card-head">
          <div>
            <div className="biz-card-title">Change password</div>
            <div className="biz-card-desc">At least 8 characters · separate from student login</div>
          </div>
        </div>
        {msg ? <div className="biz-alert success">{msg}</div> : null}
        {error ? <div className="biz-alert error">{error}</div> : null}
        <form onSubmit={changePassword}>
          <div className="biz-form-grid">
            <Field label="Current password" span2>
              <input className="biz-input" type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required autoComplete="current-password" />
            </Field>
            <Field label="New password">
              <input className="biz-input" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required minLength={8} autoComplete="new-password" />
            </Field>
            <Field label="Confirm new password">
              <input className="biz-input" type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required minLength={8} autoComplete="new-password" />
            </Field>
          </div>
          <div className="biz-form-actions">
            <button className="biz-btn biz-btn-accent" disabled={saving}>{saving ? "Saving…" : "Update password"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
