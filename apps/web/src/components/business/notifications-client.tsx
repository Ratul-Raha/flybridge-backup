"use client";

import { Bell, CheckCheck } from "lucide-react";
import { bizFetch, fmtDate } from "@/components/business/api";
import { useBizData } from "@/components/business/use-biz-data";
import { EmptyState } from "@/components/business/ui";

export function NotificationsClient() {
  const { data, loading, error, refresh } = useBizData<{ items: any[]; unreadCount: number }>("/api/business/notifications");

  async function markRead(id?: string) {
    await bizFetch(id ? `/api/business/notifications/${id}/read` : "/api/business/notifications/read-all", { method: "POST" });
    window.dispatchEvent(new Event("biz-notifications-updated"));
    refresh();
  }

  return (
    <>
      <div className="biz-toolbar">
        <div className="biz-page-sub">{data?.unreadCount ?? 0} unread notifications</div>
        <button className="biz-btn" onClick={() => markRead()} disabled={!data?.unreadCount}><CheckCheck size={15} /> Mark all read</button>
      </div>
      <div className="biz-card biz-card-pad">
        {loading ? <div className="biz-empty">Loading notifications…</div> : error ? <div className="biz-alert error">{error}</div> : !data || data.items.length === 0 ? (
          <EmptyState title="All caught up" description="Mentions, assignments, due dates and KPI updates will appear here." />
        ) : (
          <div className="biz-list">
            {data.items.map((n) => (
              <div className="biz-list-item" key={n._id}>
                <div style={{ display: "flex", gap: 12, alignItems: "center", minWidth: 0, flex: 1 }}>
                  <div className="biz-stat-icon" style={{ background: n.isRead ? "var(--biz-overlay)" : "var(--biz-accent-soft)", color: n.isRead ? "var(--biz-muted-2)" : "var(--biz-accent)" }}>
                    <Bell size={14} />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div className="biz-item-title" style={{ fontWeight: n.isRead ? 500 : 700 }}>{n.title}</div>
                    {n.body ? <div className="biz-item-sub">{n.body}</div> : null}
                    <div className="biz-item-sub">{fmtDate(n.createdAt)} · {n.type.replace(/_/g, " ")}</div>
                  </div>
                </div>
                {!n.isRead ? <button className="biz-btn" style={{ padding: "5px 10px" }} onClick={() => markRead(n._id)}>Mark read</button> : <span className="biz-pill neutral">Read</span>}
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
