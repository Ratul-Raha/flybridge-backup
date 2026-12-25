"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Bell,
  CheckSquare,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  ScrollText,
  Settings,
  Target,
  Users,
} from "lucide-react";
import { ThemeToggle } from "@/components/business/theme-toggle";
import { bizFetch, initials } from "@/components/business/api";

const NAV = [
  { href: "/business", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/business/projects", label: "Projects", icon: FolderKanban },
  { href: "/business/tasks", label: "Tasks", icon: CheckSquare },
  { href: "/business/goals", label: "Goals & KPIs", icon: Target },
  { href: "/business/people", label: "People & Positions", icon: Users },
  { href: "/business/reports", label: "Reports", icon: BarChart3 },
  { href: "/business/notifications", label: "Notifications", icon: Bell },
];

const TITLES: Record<string, { title: string; sub: string }> = {
  "/business": { title: "Executive Overview", sub: "Portfolio health, KPIs and momentum across all businesses" },
  "/business/projects": { title: "Projects", sub: "Business units, owners and delivery health" },
  "/business/tasks": { title: "Task Manager", sub: "Assignments, progress, blockers and deadlines" },
  "/business/goals": { title: "Goals & KPIs", sub: "Quarterly targets, standards and check-ins" },
  "/business/people": { title: "People & Positions", sub: "Accounts, reusable roles and project assignments" },
  "/business/reports": { title: "Reports", sub: "Cross-project analytics and exportable summaries" },
  "/business/notifications": { title: "Notifications", sub: "Mentions, assignments and KPI updates" },
  "/business/audit-log": { title: "Audit Log", sub: "Complete change history across web and MCP" },
  "/business/settings": { title: "Settings", sub: "Profile, password and appearance" },
};

export function BusinessShell({
  actor,
  children,
}: {
  actor: { name: string; email: string; globalRole: string; unreadCount: number };
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [unread, setUnread] = useState(actor.unreadCount);

  useEffect(() => {
    const refresh = () => {
      bizFetch<{ unreadCount: number }>("/api/business/me")
        .then((me) => setUnread(me.unreadCount ?? 0))
        .catch(() => {});
    };
    window.addEventListener("biz-notifications-updated", refresh);
    return () => window.removeEventListener("biz-notifications-updated", refresh);
  }, []);

  const meta = TITLES[pathname] ?? {
    title: pathname.includes("/projects/") ? "Project Workspace" : "Business Dashboard",
    sub: "FlyBridge executive operations",
  };

  const logout = async () => {
    await fetch("/api/business/auth/logout", { method: "POST" }).catch(() => {});
    window.location.href = "/business/login";
  };

  return (
    <div className="biz-shell">
      <aside className="biz-sidebar">
        <Link href="/business" className="biz-brand">
          <div className="biz-brand-mark">FB</div>
          <div>
            <div className="biz-brand-name">FlyBridge</div>
            <div className="biz-brand-sub">Business OS</div>
          </div>
        </Link>
        <nav className="biz-nav">
          <div className="biz-nav-label">Workspace</div>
          {NAV.map((item) => {
            const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link key={item.href} href={item.href} className={active ? "active" : ""}>
                <Icon className="biz-nav-icon" size={16} />
                {item.label}
                {item.href === "/business/notifications" && unread > 0 ? (
                  <span className="biz-nav-badge">{unread > 9 ? "9+" : unread}</span>
                ) : null}
              </Link>
            );
          })}
          <div className="biz-nav-label">Administration</div>
          {actor.globalRole === "super_admin" ? (
            <Link href="/business/audit-log" className={pathname.startsWith("/business/audit-log") ? "active" : ""}>
              <ScrollText className="biz-nav-icon" size={16} />
              Audit Log
            </Link>
          ) : null}
          <Link href="/business/settings" className={pathname.startsWith("/business/settings") ? "active" : ""}>
            <Settings className="biz-nav-icon" size={16} />
            Settings
          </Link>
        </nav>
        <div className="biz-sidebar-foot">
          <div className="biz-user-chip">
            <div className="biz-avatar">{initials(actor.name)}</div>
            <div style={{ minWidth: 0 }}>
              <div className="biz-user-name" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {actor.name}
              </div>
              <div className="biz-user-role">{actor.globalRole === "super_admin" ? "Super Admin" : "Member"}</div>
            </div>
          </div>
        </div>
      </aside>
      <div className="biz-main">
        <header className="biz-topbar">
          <div className="biz-topbar-left">
            <div>
              <div className="biz-crumb">FlyBridge / Business</div>
              <h1 className="biz-page-title">{meta.title}</h1>
              <div className="biz-page-sub">{meta.sub}</div>
            </div>
          </div>
          <div className="biz-topbar-right">
            <ThemeToggle compact />
            <Link href="/business/notifications" className="biz-icon-btn" title="Notifications">
              <Bell size={16} />
              {unread > 0 ? <span style={{ position: "absolute", marginTop: -22, marginLeft: 22, width: 7, height: 7, borderRadius: 99, background: "var(--biz-danger)" }} /> : null}
            </Link>
            <button className="biz-icon-btn" onClick={logout} title="Sign out" aria-label="Sign out">
              <LogOut size={16} />
            </button>
          </div>
        </header>
        <main className="biz-content">{children}</main>
      </div>
    </div>
  );
}
