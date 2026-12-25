"use client";

import { useState } from "react";
import { ArrowRight, Lock, ShieldCheck, Sparkles } from "lucide-react";
import { bizFetch } from "@/components/business/api";
import { ThemeToggle } from "@/components/business/theme-toggle";

type Actor = { name: string; email: string; globalRole: string; mustChangePassword: boolean };

export function LoginView() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [actor, setActor] = useState<Actor | null>(null);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  async function submitLogin(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const data = await bizFetch<Actor>("/api/business/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      if (data.mustChangePassword) {
        setCurrentPassword(password);
        setActor(data);
      } else {
        window.location.href = "/business";
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign-in failed");
    } finally {
      setLoading(false);
    }
  }

  async function submitChange(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (newPassword !== confirmPassword) {
      setError("New passwords do not match");
      return;
    }
    setLoading(true);
    try {
      await bizFetch("/api/business/auth/change-password", {
        method: "POST",
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      window.location.href = "/business";
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update password");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="biz-login-wrap">
      <section className="biz-login-hero">
        <div className="biz-brand">
          <div className="biz-brand-mark">FB</div>
          <div>
            <div className="biz-brand-name">FlyBridge</div>
            <div className="biz-brand-sub">Business OS</div>
          </div>
        </div>
        <div style={{ position: "relative", zIndex: 1 }}>
          <span className="biz-pill good" style={{ marginBottom: 20 }}>
            <Sparkles size={12} /> Executive Command Center
          </span>
          <h1>
            Every business. <em>One clear view.</em>
          </h1>
          <p>
            Projects, people, tasks, quarterly goals and KPIs — measured in one place, with an auditable history and
            Claude-ready operations.
          </p>
          <div className="biz-login-metrics">
            <div className="biz-login-metric"><strong>01</strong><span>Unified portfolio</span></div>
            <div className="biz-login-metric"><strong>02</strong><span>Role-based clarity</span></div>
            <div className="biz-login-metric"><strong>03</strong><span>Data-first decisions</span></div>
          </div>
        </div>
        <div className="biz-item-sub" style={{ position: "relative", zIndex: 1 }}>
          <ShieldCheck size={13} style={{ verticalAlign: "middle", marginRight: 6 }} />
          Private workspace · Separate from the student platform
        </div>
      </section>

      <section className="biz-login-panel">
        <div className="biz-login-panel-inner" style={{ width: "100%", display: "flex", justifyContent: "center" }}>
          <ThemeToggle compact />
          <div className="biz-login-card">
            {actor ? (
              <>
                <span className="biz-pill warn" style={{ marginBottom: 14 }}>
                  <Lock size={12} /> First-time setup
                </span>
                <h2>Set your password</h2>
                <p className="biz-sub">
                  Welcome, {actor.name}. Choose a new password (at least 8 characters) to secure your account.
                </p>
                <form onSubmit={submitChange}>
                  <div className="biz-field" style={{ marginTop: 20 }}>
                    <label>New password</label>
                    <input className="biz-input" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required minLength={8} autoFocus />
                  </div>
                  <div className="biz-field">
                    <label>Confirm new password</label>
                    <input className="biz-input" type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required minLength={8} />
                  </div>
                  {error ? <div className="biz-alert error" style={{ marginTop: 14 }}>{error}</div> : null}
                  <button className="biz-btn-primary" type="submit" disabled={loading}>
                    {loading ? "Saving…" : "Save and continue"} <ArrowRight size={15} />
                  </button>
                </form>
              </>
            ) : (
              <>
                <h2>Sign in</h2>
                <p className="biz-sub">Use your FlyBridge Business email and password.</p>
                <form onSubmit={submitLogin}>
                  <div className="biz-field" style={{ marginTop: 22 }}>
                    <label>Email address</label>
                    <input
                      className="biz-input"
                      type="email"
                      placeholder="dev@flybridgeedu.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      autoComplete="username"
                    />
                  </div>
                  <div className="biz-field">
                    <label>Password</label>
                    <input
                      className="biz-input"
                      type="password"
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      autoComplete="current-password"
                    />
                  </div>
                  {error ? <div className="biz-alert error" style={{ marginTop: 14 }}>{error}</div> : null}
                  <button className="biz-btn-primary" type="submit" disabled={loading}>
                    {loading ? "Signing in…" : "Enter workspace"} <ArrowRight size={15} />
                  </button>
                </form>
                <div className="biz-note">
                  Business accounts are created by the Super Admin. No public signup. Sessions are completely separate
                  from the student dashboard.
                </div>
              </>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
