import "server-only";

import { BusinessNotification, BusinessTask, BusinessUser } from "@/lib/business/models";

/** Parse @mentions from comment/task text against known business user names/emails. */
export async function resolveMentions(text: string): Promise<string[]> {
  const matches = Array.from(text.matchAll(/@([a-zA-Z0-9._-]+)/g)).map((m) => m[1].toLowerCase());
  if (matches.length === 0) return [];
  const users = await BusinessUser.find({
    status: "active",
    $or: [{ email: { $in: matches } }, { name: { $regex: new RegExp(matches.map(escapeRegex).join("|"), "i") } }],
  })
    .select("_id name email")
    .lean();
  const ids = new Set<string>();
  for (const u of users) {
    const firstName = (u.name as string).split(/\s+/)[0]?.toLowerCase();
    const handle = (u.email as string).split("@")[0]?.toLowerCase();
    if (matches.includes(handle) || matches.includes(firstName) || matches.includes((u.email as string).toLowerCase())) {
      ids.add(String(u._id));
    }
  }
  return Array.from(ids);
}

function escapeRegex(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function notifyUsers(
  userIds: string[],
  payload: {
    type: string;
    title: string;
    body?: string;
    entityType?: string;
    entityId?: string;
    projectId?: string;
    excludeUserId?: string;
  }
) {
  const unique = Array.from(new Set(userIds.filter(Boolean))).filter((id) => id !== payload.excludeUserId);
  if (unique.length === 0) return;
  await BusinessNotification.insertMany(
    unique.map((userId) => ({
      userId,
      type: payload.type,
      title: payload.title,
      body: payload.body ?? "",
      entityType: payload.entityType ?? "",
      entityId: payload.entityId ?? "",
      projectId: payload.projectId || undefined,
    }))
  );
}

export async function notifyTaskWatchers(
  taskId: string,
  payload: { type: string; title: string; body?: string; excludeUserId?: string }
) {
  const task = await BusinessTask.findById(taskId)
    .select("projectId assigneeUserId createdBy watcherUserIds title")
    .lean();
  if (!task) return;
  const ids = [
    String(task.assigneeUserId ?? ""),
    String(task.createdBy ?? ""),
    ...(task.watcherUserIds ?? []).map(String),
  ];
  await notifyUsers(ids, {
    ...payload,
    entityType: "task",
    entityId: taskId,
    projectId: String(task.projectId),
  });
}
