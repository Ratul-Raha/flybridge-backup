"use client";

import { useEffect, useMemo, useState } from "react";
import { Code2, Eye, Loader2, Mail, RotateCcw, Send, X } from "lucide-react";
import { EMAIL_TEMPLATES } from "@/lib/automation/email-templates";
import { renderEmailSubject, renderEmailTemplate } from "@/lib/automation/render";

type Recipient = {
  id: string;
  name: string;
  email: string;
};

const MAX_PERSONALIZED = 200;
const MAX_SUBJECT = 200;
const MAX_HTML = 200_000;

const PLACEHOLDER_HINTS: [string, string][] = [
  ["{{user.name}}", "Recipient's name"],
  ["{{user.email}}", "Recipient's email"],
  ["{{siteUrl}}", "Site homepage"],
  ["{{now|date}}", "Current date"],
];

export function BulkEmailModal({
  recipients,
  onClose,
  onSent,
}: {
  recipients: Recipient[];
  onClose: () => void;
  onSent: (count: number) => void;
}) {
  const [templateId, setTemplateId] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [tab, setTab] = useState<"compose" | "preview">("compose");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState<string | null>(null);
  const [customTemplates, setCustomTemplates] = useState<typeof EMAIL_TEMPLATES>([]);

  // Load admin-created templates so they appear in the "Start from a template"
  // picker alongside the built-ins. Non-admins (or a failed fetch) just see the
  // built-ins, which is the previous behaviour.
  useEffect(() => {
    let cancelled = false;
    fetch("/api/admin/email-templates/custom", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && Array.isArray(data?.templates)) {
          setCustomTemplates(data.templates as typeof EMAIL_TEMPLATES);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const templates = useMemo(() => [...EMAIL_TEMPLATES, ...customTemplates], [customTemplates]);

  const hasPlaceholders = /\{\{\s*[\w.]+/.test(subject) || /\{\{\s*[\w.]+/.test(body);
  const tooManyForPersonalization = hasPlaceholders && recipients.length > MAX_PERSONALIZED;

  const preview = useMemo(() => {
    const r = recipients[0];
    if (!r) return { subject: "", html: "" };
    const payload = { user: { id: r.id, name: r.name, email: r.email } };
    return {
      subject: renderEmailSubject(subject, payload),
      html: renderEmailTemplate(body, payload),
    };
  }, [subject, body, recipients]);

  const applyTemplate = (id: string) => {
    setTemplateId(id);
    if (!id) return;
    const t = templates.find((x) => x.id === id);
    if (t) {
      setSubject(t.subject);
      setBody(t.body);
      setTab("compose");
    }
  };

  const resetContent = () => {
    setTemplateId("");
    setSubject("");
    setBody("");
    setError(null);
  };

  const send = async () => {
    if (!subject.trim() || !body.trim() || sending) return;
    if (tooManyForPersonalization) {
      setError(`Templates with {{placeholders}} support at most ${MAX_PERSONALIZED} recipients.`);
      return;
    }
    setSending(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/users/email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userIds: recipients.map((r) => r.id), subject, html: body }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Failed to send email");
      setSummary(`Sent to ${data.sent} of ${data.total} user${data.total === 1 ? "" : "s"}`);
      setTimeout(() => onSent(data.sent), 1100);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to send email");
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget && !sending) onClose();
      }}
    >
      <div className="absolute inset-0" style={{ background: "rgba(15,17,28,0.5)", backdropFilter: "blur(2px)" }} />
      <div
        className="relative w-full max-w-2xl h-full sm:h-[84vh] flex flex-col overflow-hidden rounded-2xl border bg-white shadow-2xl"
        style={{ borderColor: "var(--line)" }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b shrink-0" style={{ borderColor: "var(--line)" }}>
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
              style={{ background: "var(--brand-soft)", color: "var(--brand)" }}
            >
              <Mail size={16} />
            </span>
            <div className="min-w-0">
              <p className="font-display text-[15px] font-semibold truncate" style={{ color: "var(--ink)" }}>
                Send email
              </p>
              <p className="text-[12px] truncate" style={{ color: "var(--body)" }}>
                {recipients.length} recipient{recipients.length === 1 ? "" : "s"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={sending}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-all duration-200 hover:bg-[#F1F0F8] disabled:opacity-40"
            style={{ borderColor: "var(--line)", color: "var(--body)" }}
            aria-label="Close"
          >
            <X size={15} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 flex flex-col gap-4">
          {/* Recipients */}
          <div className="flex flex-wrap items-center gap-1.5">
            {recipients.slice(0, 6).map((r) => (
              <span
                key={r.id}
                className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-[4px] text-[11.5px] font-medium"
                style={{ borderColor: "var(--line)", color: "var(--ink)", background: "var(--bg-soft)" }}
              >
                <span className="w-1.5 h-1.5 rounded-full" style={{ background: "var(--brand)" }} />
                {r.name || r.email}
              </span>
            ))}
            {recipients.length > 6 && (
              <span className="text-[11.5px] font-semibold px-1" style={{ color: "var(--body)" }}>
                +{recipients.length - 6} more
              </span>
            )}
          </div>

          {/* Tab switch */}
          <div className="flex items-center gap-1 rounded-xl border p-1 self-start" style={{ borderColor: "var(--line)" }}>
            {(
              [
                { key: "compose", label: "Compose", icon: Code2 },
                { key: "preview", label: "Preview", icon: Eye },
              ] as const
            ).map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-[6px] text-[12.5px] font-semibold transition-colors duration-150"
                style={tab === t.key ? { background: "var(--brand)", color: "#fff" } : { color: "var(--body)" }}
              >
                <t.icon size={13} />
                {t.label}
              </button>
            ))}
          </div>

          {tab === "compose" ? (
            <>
              {/* Template picker */}
              <div className="flex flex-col gap-1.5">
                <p className="font-mono text-[10px] uppercase tracking-[0.1em]" style={{ color: "var(--body)" }}>
                  Start from a template
                </p>
                <div className="flex items-center gap-2">
                  <select
                    value={templateId}
                    onChange={(e) => applyTemplate(e.target.value)}
                    className="flex-1 text-[13px] rounded-xl border bg-white px-3 py-[10px] focus:outline-none focus:ring-2 focus:ring-brand-2/30 cursor-pointer"
                    style={{ borderColor: "var(--line)", color: "var(--ink)" }}
                    aria-label="Email template"
                  >
                    <option value="">Blank message…</option>
                    {templates.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={resetContent}
                    className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-[10px] text-[12.5px] font-semibold transition-colors duration-150 hover:bg-[var(--bg-soft)]"
                    style={{ borderColor: "var(--line)", color: "var(--body)" }}
                  >
                    <RotateCcw size={13} />
                    Clear
                  </button>
                </div>
              </div>

              {/* Subject */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <p className="font-mono text-[10px] uppercase tracking-[0.1em]" style={{ color: "var(--body)" }}>
                    Subject
                  </p>
                  <span className="text-[11px] tabular-nums" style={{ color: subject.length > MAX_SUBJECT ? "#C0392B" : "var(--body)" }}>
                    {subject.length}/{MAX_SUBJECT}
                  </span>
                </div>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder={`e.g. A special offer inside, {{user.name}}`}
                  maxLength={MAX_SUBJECT}
                  className="text-[13px] rounded-xl border bg-white px-3.5 py-[10px] focus:outline-none focus:ring-2 focus:ring-brand-2/30"
                  style={{ borderColor: "var(--line)", color: "var(--ink)" }}
                />
              </div>

              {/* HTML body */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <p className="font-mono text-[10px] uppercase tracking-[0.1em]" style={{ color: "var(--body)" }}>
                    HTML body
                  </p>
                  <span className="text-[11px] tabular-nums" style={{ color: body.length > MAX_HTML ? "#C0392B" : "var(--body)" }}>
                    {body.length.toLocaleString()} chars
                  </span>
                </div>
                <textarea
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  spellCheck={false}
                  placeholder={`<div style="font-family:'Segoe UI',sans-serif;padding:24px;">\n  <h2>Hi {{user.name}},</h2>\n  <p>…</p>\n</div>`}
                  className="w-full min-h-[260px] resize-y text-[12.5px] leading-relaxed rounded-xl border bg-white font-mono px-3.5 py-3 focus:outline-none focus:ring-2 focus:ring-brand-2/30"
                  style={{ borderColor: "var(--line)", color: "var(--ink)" }}
                />
                {/* Placeholder hints */}
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border border-dashed px-3 py-2" style={{ borderColor: "var(--line)" }}>
                  <span className="text-[10.5px] font-semibold uppercase tracking-[0.08em]" style={{ color: "var(--body)" }}>
                    Personalise
                  </span>
                  {PLACEHOLDER_HINTS.map(([token, label]) => (
                    <span key={token} className="inline-flex items-center gap-1.5 text-[11.5px]" style={{ color: "var(--body)" }}>
                      <code className="text-[11px] font-semibold" style={{ color: "var(--brand)" }}>
                        {token}
                      </code>
                      {label}
                    </span>
                  ))}
                </div>
                {tooManyForPersonalization && (
                  <p className="text-[12px] font-semibold" style={{ color: "#DB8A2E" }}>
                    You're using placeholders with more than {MAX_PERSONALIZED} recipients — this will be blocked on send.
                  </p>
                )}
              </div>
            </>
          ) : (
            <div className="flex flex-col gap-3">
              <p className="font-mono text-[10px] uppercase tracking-[0.1em]" style={{ color: "var(--body)" }}>
                Preview for {recipients[0]?.name || "first recipient"}
              </p>
              {!subject.trim() && !body.trim() ? (
                <div
                  className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed py-16 text-center"
                  style={{ borderColor: "var(--line)", color: "var(--body)" }}
                >
                  <Mail size={20} />
                  <p className="text-[13px]">Add a subject and HTML body to preview.</p>
                </div>
              ) : (
                <>
                  <div className="rounded-xl border px-3.5 py-2.5" style={{ borderColor: "var(--line)", color: "var(--ink)" }}>
                    <span className="text-[10.5px] font-semibold uppercase tracking-[0.08em] mr-2" style={{ color: "var(--body)" }}>
                      Subject
                    </span>
                    {preview.subject}
                  </div>
                  <div className="rounded-xl border overflow-hidden" style={{ borderColor: "var(--line)" }}>
                    <iframe
                      title="Email preview"
                      srcDoc={`<!doctype html><html><body>${preview.html}</body></html>`}
                      className="w-full bg-white"
                      style={{ height: 380, border: "none" }}
                      sandbox=""
                    />
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-4 border-t shrink-0 flex flex-col gap-2" style={{ borderColor: "var(--line)" }}>
          {error && (
            <p className="text-[12.5px] font-semibold" style={{ color: "#C0392B" }}>
              {error}
            </p>
          )}
          {summary && (
            <p className="text-[12.5px] font-semibold" style={{ color: "var(--brand)" }}>
              {summary}
            </p>
          )}
          <div className="flex items-center justify-between gap-3">
            <p className="text-[12px]" style={{ color: "var(--body)" }}>
              Sent via Resend · batch size 100
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={sending}
                className="rounded-xl border px-4 py-[10px] text-[13px] font-semibold transition-colors duration-150 hover:bg-[var(--bg-soft)] disabled:opacity-40"
                style={{ borderColor: "var(--line)", color: "var(--body)" }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={send}
                disabled={sending || !subject.trim() || !body.trim() || tooManyForPersonalization}
                className="inline-flex items-center gap-2 rounded-xl px-4 py-[10px] text-[13px] font-semibold text-white transition-all duration-200 hover:opacity-90 disabled:opacity-50 disabled:pointer-events-none"
                style={{ background: "var(--brand)" }}
              >
                {sending ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
                {sending ? "Sending…" : `Send to ${recipients.length} user${recipients.length === 1 ? "" : "s"}`}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}