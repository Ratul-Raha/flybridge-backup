"use client";

import type { ReactNode } from "react";
import { X } from "lucide-react";
import { labelForStatus, toneForStatus } from "@/components/business/api";

export function StatusPill({ status, label }: { status: string; label?: string }) {
  return (
    <span className={`biz-pill ${toneForStatus(status)}`}>
      <span className="biz-dot" />
      {label ?? labelForStatus(status)}
    </span>
  );
}

export function ProgressBar({ value, warn = false }: { value: number; warn?: boolean }) {
  const clamped = Math.max(0, Math.min(100, Math.round(value || 0)));
  return (
    <div className="biz-progress-track">
      <div className={`biz-progress${warn ? " warn" : ""}`}>
        <span style={{ width: `${clamped}%` }} />
      </div>
      <small>{clamped}%</small>
    </div>
  );
}

export function Field({
  label,
  children,
  span2 = false,
}: {
  label: string;
  children: ReactNode;
  span2?: boolean;
}) {
  return (
    <div className={`biz-field${span2 ? " span-2" : ""}`}>
      <label>{label}</label>
      {children}
    </div>
  );
}

export function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <div className="biz-modal-backdrop" onClick={onClose}>
      <div className="biz-modal" onClick={(e) => e.stopPropagation()}>
        <div className="biz-modal-head">
          <h3 className="biz-modal-title">{title}</h3>
          <button className="biz-icon-btn" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function EmptyState({ title, description }: { title: string; description: string }) {
  return (
    <div className="biz-empty">
      <strong>{title}</strong>
      {description}
    </div>
  );
}
