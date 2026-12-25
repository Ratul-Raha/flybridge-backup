import "server-only";

import mongoose from "mongoose";
import { connectDb } from "@/lib/db";
import {
  canManageProject,
  canWriteProject,
  DEFAULT_POSITIONS,
  requireProjectAccess,
  type BusinessPermissionActor,
} from "@/lib/business/auth";
import {
  BusinessGoal,
  BusinessKpiDefinition,
  BusinessKpiEntry,
  BusinessPosition,
  BusinessProject,
  BusinessProjectMember,
  BusinessTask,
  BusinessTaskActivity,
  BusinessTaskComment,
  BusinessUser,
} from "@/lib/business/models";
import { slugify, currentQuarter, type KpiStatus } from "@/lib/business/constants";
import { BusinessError } from "@/lib/business/errors";
import { hashPassword } from "@/lib/business/password";
import { logBusinessAudit, type AuditActor } from "@/lib/business/audit";
import { notifyTaskWatchers, notifyUsers, resolveMentions } from "@/lib/business/notifications";

export type ActionActor = AuditActor & BusinessPermissionActor;

function assertId(id: string, label = "id"): void {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new BusinessError(400, `Invalid ${label}`);
  }
}

export async function ensureDefaultPositions(): Promise<void> {
  await connectDb();
  for (const pos of DEFAULT_POSITIONS) {
    const slug = slugify(pos.name);
    await BusinessPosition.updateOne(
      { slug },
      { $setOnInsert: { name: pos.name, slug, description: pos.description, isSystem: true } },
      { upsert: true }
    );
  }
}

export async function getOrCreatePosition(name: string, actor: ActionActor) {
  const slug = slugify(name);
  if (!slug) throw new BusinessError(400, "Position name is invalid");
  const existing = await BusinessPosition.findOne({ slug }).lean();
  if (existing) return existing;
  await ensureDefaultPositions();
  const again = await BusinessPosition.findOne({ slug }).lean();
  if (again) return again;
  const created = await BusinessPosition.create({
    name: name.trim(),
    slug,
    createdBy: actor.userId,
  });
  await logBusinessAudit(actor, "position.created", {
    entityType: "position",
    entityId: String(created._id),
    meta: { name: created.name },
  });
  return created;
}

export async function createProject(
  input: {
    name: string;
    code?: string;
    description?: string;
    status?: string;
    priority?: string;
    ownerUserId?: string;
    startDate?: string | null;
    dueDate?: string | null;
    tags?: string[];
    color?: string;
  },
  actor: ActionActor
) {
  await connectDb();
  const baseSlug = slugify(input.name) || `project-${Date.now()}`;
  let slug = baseSlug;
  let n = 2;
  while (await BusinessProject.exists({ slug })) {
    slug = `${baseSlug}-${n++}`;
  }
  const project = await BusinessProject.create({
    name: input.name.trim(),
    slug,
    code: input.code?.trim() ?? "",
    description: input.description?.trim() ?? "",
    status: input.status ?? "active",
    priority: input.priority ?? "medium",
    ownerUserId: input.ownerUserId || undefined,
    startDate: input.startDate ? new Date(input.startDate) : undefined,
    dueDate: input.dueDate ? new Date(input.dueDate) : undefined,
    tags: input.tags ?? [],
    color: input.color ?? "#b4f46a",
    createdBy: actor.userId,
  });
  if (input.ownerUserId) {
    await assignProjectMember(
      { projectId: String(project._id), userId: input.ownerUserId, positionName: "Owner", projectRole: "project_owner" },
      actor
    );
  }
  await logBusinessAudit(actor, "project.created", {
    entityType: "project",
    entityId: String(project._id),
    projectId: String(project._id),
    meta: { name: project.name },
  });
  return project;
}

export async function updateProject(
  projectId: string,
  input: Record<string, unknown>,
  actor: ActionActor
) {
  assertId(projectId, "project id");
  await connectDb();
  const role = await requireProjectAccess(actor, projectId, ["project_owner", "project_lead"]);
  if (!canManageProject(role)) throw new BusinessError(403, "Not allowed to manage this project");
  const allowed = ["name", "code", "description", "status", "priority", "ownerUserId", "startDate", "dueDate", "tags", "color"];
  const patch: Record<string, unknown> = {};
  for (const key of allowed) {
    if (key in input) patch[key] = input[key];
  }
  if (patch.startDate) patch.startDate = new Date(String(patch.startDate));
  if (patch.dueDate) patch.dueDate = new Date(String(patch.dueDate));
  const project = await BusinessProject.findByIdAndUpdate(projectId, { $set: patch }, { new: true });
  if (!project) throw new BusinessError(404, "Project not found");
  await logBusinessAudit(actor, "project.updated", {
    entityType: "project",
    entityId: projectId,
    projectId,
    meta: patch,
  });
  return project;
}

export async function assignProjectMember(
  input: {
    projectId: string;
    userId: string;
    positionId?: string;
    positionName?: string;
    projectRole?: string;
    isPrimaryOwner?: boolean;
  },
  actor: ActionActor
) {
  assertId(input.projectId, "project id");
  assertId(input.userId, "user id");
  await connectDb();
  const role = await requireProjectAccess(actor, input.projectId, ["project_owner", "project_lead"]);
  if (!canManageProject(role)) throw new BusinessError(403, "Not allowed to assign members");
  const user = await BusinessUser.findById(input.userId).select("_id name email status").lean();
  if (!user || user.status !== "active") throw new BusinessError(400, "User not found or suspended");

  let positionId: mongoose.Types.ObjectId | undefined;
  let positionName = "";
  if (input.positionId) {
    assertId(input.positionId, "position id");
    const pos = await BusinessPosition.findById(input.positionId).lean();
    if (!pos) throw new BusinessError(400, "Position not found");
    positionId = pos._id as mongoose.Types.ObjectId;
    positionName = pos.name;
  } else if (input.positionName?.trim()) {
    const pos = await getOrCreatePosition(input.positionName.trim(), actor);
    positionId = pos._id as mongoose.Types.ObjectId;
    positionName = pos.name;
  }

  const projectRole = input.projectRole ?? "contributor";
  const member = await BusinessProjectMember.findOneAndUpdate(
    { projectId: input.projectId, userId: input.userId },
    {
      $set: {
        removedAt: null,
        positionId,
        positionName,
        projectRole,
        isPrimaryOwner: Boolean(input.isPrimaryOwner),
        createdBy: actor.userId,
      },
      $setOnInsert: { joinedAt: new Date() },
    },
    { new: true, upsert: true }
  );
  if (input.isPrimaryOwner) {
    await BusinessProject.updateOne({ _id: input.projectId }, { $set: { ownerUserId: input.userId } });
  }
  await notifyUsers([input.userId], {
    type: "project_assigned",
    title: `Assigned to ${positionName || projectRole}`,
    body: `You were added to a FlyBridge project as ${positionName || projectRole}.`,
    entityType: "project",
    entityId: input.projectId,
    projectId: input.projectId,
    excludeUserId: actor.userId,
  });
  await logBusinessAudit(actor, "project.member_assigned", {
    entityType: "project_member",
    entityId: String(member._id),
    projectId: input.projectId,
    meta: { userId: input.userId, positionName, projectRole },
  });
  return member;
}

export async function createBusinessUser(
  input: { name: string; email: string; password: string; title?: string; globalRole?: string },
  actor: ActionActor
) {
  await connectDb();
  const email = input.email.trim().toLowerCase();
  if (await BusinessUser.exists({ email })) throw new BusinessError(409, "Email already in use");
  const user = await BusinessUser.create({
    name: input.name.trim(),
    email,
    passwordHash: hashPassword(input.password),
    globalRole: input.globalRole === "super_admin" ? "super_admin" : "member",
    title: input.title?.trim() ?? "",
    mustChangePassword: true,
    createdBy: actor.userId,
    updatedBy: actor.userId,
  });
  await logBusinessAudit(actor, "user.created", {
    entityType: "business_user",
    entityId: String(user._id),
    meta: { email, globalRole: user.globalRole },
  });
  return user;
}

export async function createTask(
  input: {
    projectId: string;
    title: string;
    description?: string;
    status?: string;
    priority?: string;
    progressPercent?: number;
    assigneeUserId?: string | null;
    assigneePositionId?: string | null;
    startDate?: string | null;
    dueDate?: string | null;
    quarter?: string;
    goalId?: string | null;
    kpiId?: string | null;
    labels?: string[];
    blockerReason?: string;
  },
  actor: ActionActor
) {
  assertId(input.projectId, "project id");
  await connectDb();
  const role = await requireProjectAccess(actor, input.projectId, ["project_owner", "project_lead", "contributor"]);
  const status = input.status ?? "todo";
  const progressPercent = status === "done" ? 100 : Math.min(100, Math.max(0, Number(input.progressPercent ?? 0)));
  const task = await BusinessTask.create({
    ...input,
    status,
    progressPercent,
    assigneeUserId: input.assigneeUserId || undefined,
    assigneePositionId: input.assigneePositionId || undefined,
    startDate: input.startDate ? new Date(input.startDate) : undefined,
    dueDate: input.dueDate ? new Date(input.dueDate) : undefined,
    quarter: input.quarter || currentQuarter(),
    goalId: input.goalId || undefined,
    kpiId: input.kpiId || undefined,
    completedAt: status === "done" ? new Date() : undefined,
    createdBy: actor.userId,
    watcherUserIds: input.assigneeUserId ? [input.assigneeUserId] : [],
  });
  await BusinessTaskActivity.create({
    taskId: task._id,
    projectId: task.projectId,
    actorUserId: actor.userId,
    type: "created",
    meta: { title: task.title },
  });
  if (input.assigneeUserId) {
    await notifyUsers([input.assigneeUserId], {
      type: "task_assigned",
      title: `Task assigned: ${task.title}`,
      body: `${actor.name} assigned you a task.`,
      entityType: "task",
      entityId: String(task._id),
      projectId: input.projectId,
      excludeUserId: actor.userId,
    });
  }
  await logBusinessAudit(actor, "task.created", {
    entityType: "task",
    entityId: String(task._id),
    projectId: input.projectId,
    meta: { title: task.title, assigneeUserId: input.assigneeUserId ?? null },
  });
  void role;
  return task;
}

export async function updateTask(
  taskId: string,
  input: Record<string, unknown>,
  actor: ActionActor
) {
  assertId(taskId, "task id");
  await connectDb();
  const existing = await BusinessTask.findById(taskId).lean();
  if (!existing) throw new BusinessError(404, "Task not found");
  await requireProjectAccess(actor, String(existing.projectId), ["project_owner", "project_lead", "contributor"]);
  const allowed = [
    "title", "description", "status", "priority", "progressPercent",
    "assigneeUserId", "assigneePositionId", "startDate", "dueDate",
    "quarter", "goalId", "kpiId", "labels", "blockerReason", "watcherUserIds",
  ];
  const patch: Record<string, unknown> = {};
  for (const key of allowed) if (key in input) patch[key] = input[key];
  if (patch.startDate) patch.startDate = new Date(String(patch.startDate));
  if (patch.dueDate) patch.dueDate = new Date(String(patch.dueDate));
  if (patch.progressPercent !== undefined) {
    patch.progressPercent = Math.min(100, Math.max(0, Number(patch.progressPercent)));
  }
  if (patch.status === "done") {
    patch.progressPercent = 100;
    patch.completedAt = new Date();
  } else if ("status" in patch && existing.status === "done") {
    patch.completedAt = null;
  }
  const task = await BusinessTask.findByIdAndUpdate(taskId, { $set: patch }, { new: true });
  for (const key of Object.keys(patch)) {
    await BusinessTaskActivity.create({
      taskId,
      projectId: existing.projectId,
      actorUserId: actor.userId,
      type: `updated.${key}`,
      meta: { from: (existing as Record<string, unknown>)[key] ?? null, to: patch[key] ?? null },
    });
  }
  if (patch.assigneeUserId && patch.assigneeUserId !== String(existing.assigneeUserId ?? "")) {
    await notifyUsers([String(patch.assigneeUserId)], {
      type: "task_assigned",
      title: `Task assigned: ${task.title}`,
      body: `${actor.name} assigned you a task.`,
      entityType: "task",
      entityId: taskId,
      projectId: String(existing.projectId),
      excludeUserId: actor.userId,
    });
  }
  await logBusinessAudit(actor, "task.updated", {
    entityType: "task",
    entityId: taskId,
    projectId: String(existing.projectId),
    meta: patch,
  });
  return task;
}

export async function addTaskComment(
  taskId: string,
  body: string,
  actor: ActionActor
) {
  assertId(taskId, "task id");
  await connectDb();
  const task = await BusinessTask.findById(taskId).lean();
  if (!task) throw new BusinessError(404, "Task not found");
  await requireProjectAccess(actor, String(task.projectId), ["project_owner", "project_lead", "contributor"]);
  const mentionsUserIds = await resolveMentions(body);
  const comment = await BusinessTaskComment.create({
    taskId,
    projectId: task.projectId,
    authorUserId: actor.userId,
    body,
    mentionsUserIds,
  });
  await BusinessTask.updateOne({ _id: taskId }, { $set: { lastCommentAt: new Date() } });
  await BusinessTaskActivity.create({
    taskId,
    projectId: task.projectId,
    actorUserId: actor.userId,
    type: "commented",
    meta: { commentId: String(comment._id) },
  });
  if (mentionsUserIds.length > 0) {
    await notifyUsers(mentionsUserIds, {
      type: "comment_mention",
      title: `${actor.name} mentioned you`,
      body: `On "${task.title}": ${body.slice(0, 160)}`,
      entityType: "task",
      entityId: taskId,
      projectId: String(task.projectId),
      excludeUserId: actor.userId,
    });
  }
  await notifyTaskWatchers(taskId, {
    type: "task_commented",
    title: `New comment on "${task.title}"`,
    body: `${actor.name}: ${body.slice(0, 160)}`,
    excludeUserId: actor.userId,
  });
  await logBusinessAudit(actor, "task.commented", {
    entityType: "task",
    entityId: taskId,
    projectId: String(task.projectId),
  });
  return comment;
}

export async function createGoal(
  input: {
    projectId?: string | null;
    title: string;
    description?: string;
    quarter?: string;
    ownerUserId?: string | null;
    startDate?: string | null;
    endDate?: string | null;
    status?: string;
  },
  actor: ActionActor
) {
  await connectDb();
  if (input.projectId) {
    await requireProjectAccess(actor, input.projectId, ["project_owner", "project_lead"]);
  }
  const quarter = input.quarter || currentQuarter();
  const [yearStr, qStr] = quarter.split("-Q");
  const year = Number(yearStr) || new Date().getUTCFullYear();
  const quarterNumber = Number(qStr) || 1;
  const goal = await BusinessGoal.create({
    projectId: input.projectId || undefined,
    title: input.title.trim(),
    description: input.description?.trim() ?? "",
    quarter,
    year,
    quarterNumber,
    ownerUserId: input.ownerUserId || undefined,
    startDate: input.startDate ? new Date(input.startDate) : undefined,
    endDate: input.endDate ? new Date(input.endDate) : undefined,
    status: input.status ?? "active",
    createdBy: actor.userId,
  });
  if (input.ownerUserId) {
    await notifyUsers([input.ownerUserId], {
      type: "goal_assigned",
      title: `Quarterly goal: ${goal.title}`,
      body: `You own ${quarter} goal "${goal.title}".`,
      entityType: "goal",
      entityId: String(goal._id),
      projectId: input.projectId || undefined,
      excludeUserId: actor.userId,
    });
  }
  await logBusinessAudit(actor, "goal.created", {
    entityType: "goal",
    entityId: String(goal._id),
    projectId: input.projectId || null,
    meta: { title: goal.title, quarter },
  });
  return goal;
}

export function computeKpiStatus(
  actualValue: number,
  targetValue: number,
  direction: "higher_is_better" | "lower_is_better" | "target_exact"
): { status: KpiStatus; progressPercent: number } {
  if (targetValue === 0) {
    return { status: actualValue === 0 ? "achieved" : "off_track", progressPercent: actualValue === 0 ? 100 : 0 };
  }
  if (direction === "lower_is_better") {
    const ratio = targetValue / Math.max(actualValue, 0.0001);
    const progress = Math.min(100, Math.round(ratio * 100));
    return {
      status: actualValue <= targetValue ? "achieved" : ratio >= 0.9 ? "on_track" : ratio >= 0.7 ? "at_risk" : "off_track",
      progressPercent: progress,
    };
  }
  if (direction === "target_exact") {
    const diff = Math.abs(actualValue - targetValue) / Math.abs(targetValue);
    const progress = Math.max(0, Math.min(100, Math.round((1 - diff) * 100)));
    return {
      status: diff <= 0.001 ? "achieved" : diff <= 0.1 ? "on_track" : diff <= 0.3 ? "at_risk" : "off_track",
      progressPercent: progress,
    };
  }
  const ratio = actualValue / targetValue;
  const progress = Math.max(0, Math.min(100, Math.round(ratio * 100)));
  return {
    status: ratio >= 1 ? "achieved" : ratio >= 0.9 ? "on_track" : ratio >= 0.7 ? "at_risk" : "off_track",
    progressPercent: progress,
  };
}

export async function createKpi(
  input: {
    projectId?: string | null;
    title: string;
    description?: string;
    category?: string;
    unit?: string;
    direction?: "higher_is_better" | "lower_is_better" | "target_exact";
    targetValue: number;
    baselineValue?: number;
    cadence?: string;
    quarter?: string;
    ownerUserId?: string | null;
    ownerPositionId?: string | null;
    weight?: number;
  },
  actor: ActionActor
) {
  await connectDb();
  if (input.projectId) {
    await requireProjectAccess(actor, input.projectId, ["project_owner", "project_lead"]);
  }
  const quarter = input.quarter || currentQuarter();
  const kpi = await BusinessKpiDefinition.create({
    ...input,
    projectId: input.projectId || undefined,
    quarter,
    year: Number(quarter.split("-Q")[0]) || undefined,
    ownerUserId: input.ownerUserId || undefined,
    ownerPositionId: input.ownerPositionId || undefined,
    createdBy: actor.userId,
  });
  await logBusinessAudit(actor, "kpi.created", {
    entityType: "kpi",
    entityId: String(kpi._id),
    projectId: input.projectId || null,
    meta: { title: kpi.title, targetValue: kpi.targetValue },
  });
  return kpi;
}

export async function recordKpiEntry(
  input: {
    kpiId: string;
    periodLabel: string;
    periodStart?: string;
    periodEnd?: string;
    actualValue: number;
    note?: string;
    evidenceUrl?: string;
  },
  actor: ActionActor
) {
  assertId(input.kpiId, "kpi id");
  await connectDb();
  const kpi = await BusinessKpiDefinition.findById(input.kpiId).lean();
  if (!kpi) throw new BusinessError(404, "KPI not found");
  if (kpi.projectId) {
    await requireProjectAccess(actor, String(kpi.projectId), ["project_owner", "project_lead", "contributor"]);
  }
  const periodStart = input.periodStart ? new Date(input.periodStart) : new Date(`${input.periodLabel.slice(0, 4)}-01-01T00:00:00.000Z`);
  const periodEnd = input.periodEnd ? new Date(input.periodEnd) : new Date(periodStart.getUTCFullYear(), periodStart.getUTCMonth() + 1, 0);
  const { status, progressPercent } = computeKpiStatus(
    Number(input.actualValue),
    Number(kpi.targetValue),
    kpi.direction as "higher_is_better" | "lower_is_better" | "target_exact"
  );
  const entry = await BusinessKpiEntry.findOneAndUpdate(
    { kpiId: input.kpiId, periodLabel: input.periodLabel },
    {
      $set: {
        projectId: kpi.projectId ?? undefined,
        periodStart,
        periodEnd,
        actualValue: Number(input.actualValue),
        targetValueSnapshot: Number(kpi.targetValue),
        progressPercent,
        status,
        note: input.note ?? "",
        evidenceUrl: input.evidenceUrl ?? "",
        updatedBy: actor.userId,
      },
    },
    { new: true, upsert: true }
  );
  if (kpi.ownerUserId) {
    await notifyUsers([String(kpi.ownerUserId)], {
      type: "kpi_updated",
      title: `KPI updated: ${kpi.title}`,
      body: `${actor.name} recorded ${input.actualValue} ${kpi.unit} (${status.replace("_", " ")}).`,
      entityType: "kpi",
      entityId: String(kpi._id),
      projectId: kpi.projectId ? String(kpi.projectId) : undefined,
      excludeUserId: actor.userId,
    });
  }
  await logBusinessAudit(actor, "kpi.entry_recorded", {
    entityType: "kpi_entry",
    entityId: String(entry._id),
    projectId: kpi.projectId ? String(kpi.projectId) : null,
    meta: { kpiId: input.kpiId, periodLabel: input.periodLabel, actualValue: input.actualValue, status },
  });
  return entry;
}

export async function getVisibleProjectIds(actor: BusinessPermissionActor): Promise<string[] | null> {
  if (actor.globalRole === "super_admin") return null; // null = all
  await connectDb();
  const memberships = await BusinessProjectMember.find({ userId: actor.userId, removedAt: null })
    .select("projectId")
    .lean();
  return memberships.map((m) => String(m.projectId));
}
