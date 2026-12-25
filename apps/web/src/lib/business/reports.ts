import "server-only";

import { connectDb } from "@/lib/db";
import type { BusinessPermissionActor } from "@/lib/business/auth";
import { getVisibleProjectIds } from "@/lib/business/actions";
import {
  BusinessAuditLog,
  BusinessGoal,
  BusinessKpiDefinition,
  BusinessKpiEntry,
  BusinessProject,
  BusinessProjectMember,
  BusinessTask,
  BusinessTaskComment,
  BusinessUser,
} from "@/lib/business/models";
import { currentQuarter } from "@/lib/business/constants";

async function scopeFilter(actor: BusinessPermissionActor): Promise<Record<string, unknown>> {
  const ids = await getVisibleProjectIds(actor);
  return ids === null ? {} : { projectId: { $in: ids } };
}

export async function getOverviewReport(actor: BusinessPermissionActor) {
  await connectDb();
  const projectScope = await scopeFilter(actor);
  const projects = await BusinessProject.find({
    ...projectScope,
    status: { $ne: "archived" },
  })
    .sort({ updatedAt: -1 })
    .lean();
  const projectIds = projects.map((p) => String(p._id));
  const taskScope = projectIds.length ? { projectId: { $in: projectIds } } : { projectId: { $in: [] as string[] } };
  // Company-wide KPI standards (projectId: null) count toward executive health.
  const kpiScope: Record<string, unknown> = actor.globalRole === "super_admin"
    ? {}
    : { projectId: { $in: [...projectIds, null] } };
  const now = new Date();
  const startOfToday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const in7Days = new Date(startOfToday.getTime() + 7 * 86400_000);

  const [tasks, kpis, entries, goals, members, userCount, activity] = await Promise.all([
    BusinessTask.find(taskScope).lean(),
    BusinessKpiDefinition.find({ ...kpiScope, status: "active" }).lean(),
    BusinessKpiEntry.find(kpiScope).sort({ updatedAt: -1 }).lean(),
    BusinessGoal.find({ ...taskScope, quarter: currentQuarter() }).lean(),
    BusinessProjectMember.find({ projectId: { $in: projectIds }, removedAt: null }).lean(),
    BusinessUser.countDocuments({ status: "active" }),
    BusinessAuditLog.find(actor.globalRole === "super_admin" ? {} : taskScope)
      .sort({ createdAt: -1 })
      .limit(8)
      .lean(),
  ]);

  const openTasks = tasks.filter((t) => t.status !== "done" && t.status !== "cancelled");
  const overdueTasks = openTasks.filter((t) => t.dueDate && new Date(t.dueDate) < now);
  const dueThisWeek = openTasks.filter((t) => t.dueDate && new Date(t.dueDate) >= startOfToday && new Date(t.dueDate) <= in7Days);
  const completedThisWeek = tasks.filter(
    (t) => t.status === "done" && t.completedAt && new Date(t.completedAt) >= new Date(now.getTime() - 7 * 86400_000)
  );

  // Latest check-in per KPI
  const latestByKpi = new Map<string, (typeof entries)[number]>();
  for (const e of entries) {
    const key = String(e.kpiId);
    if (!latestByKpi.has(key)) latestByKpi.set(key, e);
  }
  const kpiHealth = { on_track: 0, at_risk: 0, off_track: 0, achieved: 0, no_data: 0 };
  for (const kpi of kpis) {
    const entry = latestByKpi.get(String(kpi._id));
    if (!entry) kpiHealth.no_data++;
    else kpiHealth[entry.status as keyof typeof kpiHealth]++;
  }
  const measured = kpis.length - kpiHealth.no_data;
  const healthy = kpiHealth.on_track + kpiHealth.achieved;
  const kpiScore = measured > 0 ? Math.round((healthy / measured) * 100) : 0;

  const byProject = projects.map((p) => {
    const pid = String(p._id);
    const pTasks = tasks.filter((t) => String(t.projectId) === pid);
    const pOpen = pTasks.filter((t) => t.status !== "done" && t.status !== "cancelled");
    const pOverdue = pOpen.filter((t) => t.dueDate && new Date(t.dueDate) < now).length;
    const pKpis = kpis.filter((k) => String(k.projectId) === pid);
    const pEntries = pKpis.map((k) => latestByKpi.get(String(k._id))).filter(Boolean);
    const pKpiProgress = pEntries.length
      ? Math.round(pEntries.reduce((sum, e) => sum + (e?.progressPercent ?? 0), 0) / pEntries.length)
      : 0;
    const pTaskProgress = pTasks.length
      ? Math.round(pTasks.reduce((sum, t) => sum + (t.progressPercent ?? 0), 0) / pTasks.length)
      : 0;
    const healthScore = Math.max(0, Math.min(100, Math.round(pKpiProgress * 0.6 + pTaskProgress * 0.4 - pOverdue * 4)));
    const owner = (members as any[]).find((m) => String(m.projectId) === pid && m.isPrimaryOwner);
    return {
      id: pid,
      name: p.name,
      code: p.code,
      status: p.status,
      priority: p.priority,
      color: p.color,
      dueDate: p.dueDate ?? null,
      healthScore,
      openTasks: pOpen.length,
      overdueTasks: pOverdue,
      kpiCount: pKpis.length,
      kpiProgress: pKpiProgress,
      ownerUserId: owner ? String(owner.userId) : p.ownerUserId ? String(p.ownerUserId) : null,
      updatedAt: p.updatedAt,
    };
  });

  // Weekly task completion bars (last 7 days)
  const velocity = Array.from({ length: 7 }, (_, i) => {
    const dayStart = new Date(startOfToday.getTime() - (6 - i) * 86400_000);
    const dayEnd = new Date(dayStart.getTime() + 86400_000);
    const count = tasks.filter(
      (t) => t.completedAt && new Date(t.completedAt) >= dayStart && new Date(t.completedAt) < dayEnd
    ).length;
    return { label: dayStart.toISOString().slice(5, 10), count };
  });

  const statusBreakdown = ["todo", "in_progress", "blocked", "review", "done"].map((s) => ({
    status: s,
    count: tasks.filter((t) => t.status === s).length,
  }));

  return {
    quarter: currentQuarter(),
    stats: {
      activeProjects: projects.filter((p) => p.status === "active").length,
      totalProjects: projects.length,
      openTasks: openTasks.length,
      overdueTasks: overdueTasks.length,
      dueThisWeek: dueThisWeek.length,
      completedThisWeek: completedThisWeek.length,
      kpiScore,
      kpiHealth,
      activeGoals: goals.filter((g) => g.status === "active").length,
      people: userCount,
    },
    projectHealth: byProject.sort((a, b) => b.healthScore - a.healthScore),
    velocity,
    statusBreakdown,
    goals: goals.slice(0, 6).map((g) => ({
      id: String(g._id),
      title: g.title,
      quarter: g.quarter,
      status: g.status,
      progressPercent: g.progressPercent,
      projectId: g.projectId ? String(g.projectId) : null,
    })),
    recentActivity: activity.map((a) => ({
      id: String(a._id),
      action: a.action,
      actorName: a.actorName,
      actorSource: a.actorSource,
      projectId: a.projectId ? String(a.projectId) : null,
      meta: a.meta,
      createdAt: a.createdAt,
    })),
  };
}

export async function getProjectReport(projectId: string) {
  await connectDb();
  const [project, tasks, kpis, entries, goals, members, comments] = await Promise.all([
    BusinessProject.findById(projectId).lean(),
    BusinessTask.find({ projectId }).sort({ dueDate: 1 }).lean(),
    BusinessKpiDefinition.find({ projectId, status: "active" }).lean(),
    BusinessKpiEntry.find({ projectId }).sort({ updatedAt: -1 }).lean(),
    BusinessGoal.find({ projectId }).sort({ quarter: -1 }).lean(),
    BusinessProjectMember.find({ projectId, removedAt: null }).lean(),
    BusinessTaskComment.countDocuments({ projectId }),
  ]);
  if (!project) return null;
  const latestByKpi = new Map<string, (typeof entries)[number]>();
  for (const e of entries) {
    const key = String(e.kpiId);
    if (!latestByKpi.has(key)) latestByKpi.set(key, e);
  }
  const now = new Date();
  const openTasks = tasks.filter((t) => t.status !== "done" && t.status !== "cancelled");
  const overdue = openTasks.filter((t) => t.dueDate && new Date(t.dueDate) < now);
  const kpiCards = kpis.map((k) => {
    const latest = latestByKpi.get(String(k._id));
    return {
      id: String(k._id),
      title: k.title,
      unit: k.unit,
      targetValue: k.targetValue,
      actualValue: latest?.actualValue ?? null,
      status: latest?.status ?? "no_data",
      progressPercent: latest?.progressPercent ?? 0,
      periodLabel: latest?.periodLabel ?? null,
      cadence: k.cadence,
      ownerUserId: k.ownerUserId ? String(k.ownerUserId) : null,
    };
  });
  const score = kpiCards.length
    ? Math.round(kpiCards.reduce((s, k) => s + k.progressPercent, 0) / kpiCards.length)
    : tasks.length
      ? Math.round(tasks.reduce((s, t) => s + (t.progressPercent ?? 0), 0) / tasks.length)
      : 0;
  return {
    project,
    stats: {
      healthScore: Math.max(0, Math.min(100, score - overdue.length * 4)),
      totalTasks: tasks.length,
      openTasks: openTasks.length,
      overdueTasks: overdue.length,
      completedTasks: tasks.filter((t) => t.status === "done").length,
      comments,
      memberCount: members.length,
      kpiCount: kpis.length,
    },
    statusBreakdown: ["todo", "in_progress", "blocked", "review", "done"].map((s) => ({
      status: s,
      count: tasks.filter((t) => t.status === s).length,
    })),
    kpiCards,
    goals: goals.map((g) => ({
      id: String(g._id),
      title: g.title,
      quarter: g.quarter,
      status: g.status,
      progressPercent: g.progressPercent,
    })),
    members: members.map((m) => ({
      id: String(m._id),
      userId: String(m.userId),
      positionName: m.positionName,
      projectRole: m.projectRole,
    })),
    recentTasks: tasks.slice(0, 8),
  };
}
