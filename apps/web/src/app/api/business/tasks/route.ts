import { NextRequest } from "next/server";
import { z } from "zod";
import { requireBusinessSession } from "@/lib/business/auth";
import { connectDb } from "@/lib/db";
import { BusinessTask, BusinessUser } from "@/lib/business/models";
import { createTask, getVisibleProjectIds } from "@/lib/business/actions";
import { businessError, businessOk, clientMeta } from "@/lib/business/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const createSchema = z.object({
  projectId: z.string().min(1),
  title: z.string().min(1).max(200),
  description: z.string().max(5000).optional(),
  status: z.string().optional(),
  priority: z.string().optional(),
  progressPercent: z.number().min(0).max(100).optional(),
  assigneeUserId: z.string().nullable().optional(),
  assigneePositionId: z.string().nullable().optional(),
  startDate: z.string().nullable().optional(),
  dueDate: z.string().nullable().optional(),
  quarter: z.string().optional(),
  goalId: z.string().nullable().optional(),
  kpiId: z.string().nullable().optional(),
  labels: z.array(z.string()).optional(),
  blockerReason: z.string().optional(),
});

export async function GET(request: NextRequest) {
  try {
    const actor = await requireBusinessSession();
    await connectDb();
    const params = request.nextUrl.searchParams;
    const visible = await getVisibleProjectIds(actor);
    const filter: Record<string, unknown> =
      visible === null ? {} : { projectId: { $in: visible } };
    const projectId = params.get("projectId");
    if (projectId) filter.projectId = projectId;
    const status = params.get("status");
    if (status && status !== "all") filter.status = status;
    const priority = params.get("priority");
    if (priority && priority !== "all") filter.priority = priority;
    const assigneeUserId = params.get("assigneeUserId");
    if (assigneeUserId === "me") filter.assigneeUserId = actor.userId;
    else if (assigneeUserId && assigneeUserId !== "all") filter.assigneeUserId = assigneeUserId;
    const quarter = params.get("quarter");
    if (quarter && quarter !== "all") filter.quarter = quarter;
    const q = params.get("q")?.trim();
    if (q) filter.title = { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };

    const tasks = await BusinessTask.find(filter)
      .sort({ dueDate: 1, createdAt: -1 })
      .limit(200)
      .lean();
    const users = await BusinessUser.find({ _id: { $in: tasks.map((t) => String(t.assigneeUserId ?? "")) } })
      .select("name email")
      .lean();
    return businessOk(
      tasks.map((t) => ({
        ...t,
        assignee: users.find((u) => String(u._id) === String(t.assigneeUserId ?? "")) ?? null,
      }))
    );
  } catch (error) {
    return businessError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const actor = await requireBusinessSession();
    const input = createSchema.parse(await request.json());
    const task = await createTask(input, { ...actor, ...clientMeta(request) });
    return businessOk(task, 201);
  } catch (error) {
    return businessError(error);
  }
}
