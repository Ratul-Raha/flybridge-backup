import { NextRequest } from "next/server";
import mongoose from "mongoose";
import { requireBusinessSession, requireProjectAccess } from "@/lib/business/auth";
import { connectDb } from "@/lib/db";
import { BusinessTask, BusinessTaskActivity, BusinessTaskComment } from "@/lib/business/models";
import { updateTask } from "@/lib/business/actions";
import { businessError, businessOk, clientMeta } from "@/lib/business/http";
import { logBusinessAudit } from "@/lib/business/audit";
import { BusinessError } from "@/lib/business/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const actor = await requireBusinessSession();
    if (!mongoose.Types.ObjectId.isValid(params.id)) throw new BusinessError(400, "Invalid task id");
    await connectDb();
    const task = await BusinessTask.findById(params.id).lean();
    if (!task) throw new BusinessError(404, "Task not found");
    await requireProjectAccess(actor, String(task.projectId));
    const [comments, activity] = await Promise.all([
      BusinessTaskComment.find({ taskId: params.id }).sort({ createdAt: 1 }).lean(),
      BusinessTaskActivity.find({ taskId: params.id }).sort({ createdAt: -1 }).limit(40).lean(),
    ]);
    return businessOk({ task, comments, activity });
  } catch (error) {
    return businessError(error);
  }
}

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const actor = await requireBusinessSession();
    if (!mongoose.Types.ObjectId.isValid(params.id)) throw new BusinessError(400, "Invalid task id");
    const patch = await request.json();
    const task = await updateTask(params.id, patch, { ...actor, ...clientMeta(request) });
    return businessOk(task);
  } catch (error) {
    return businessError(error);
  }
}

export async function DELETE(_request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const actor = await requireBusinessSession();
    if (!mongoose.Types.ObjectId.isValid(params.id)) throw new BusinessError(400, "Invalid task id");
    await connectDb();
    const task = await BusinessTask.findById(params.id).lean();
    if (!task) throw new BusinessError(404, "Task not found");
    await requireProjectAccess(actor, String(task.projectId), ["project_owner", "project_lead"]);
    await BusinessTask.deleteOne({ _id: params.id });
    await logBusinessAudit(actor, "task.deleted", {
      entityType: "task",
      entityId: params.id,
      projectId: String(task.projectId),
    });
    return businessOk({ ok: true });
  } catch (error) {
    return businessError(error);
  }
}
