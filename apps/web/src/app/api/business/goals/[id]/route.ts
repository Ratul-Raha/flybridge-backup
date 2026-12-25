import { NextRequest } from "next/server";
import mongoose from "mongoose";
import { z } from "zod";
import { requireBusinessSession, requireProjectAccess } from "@/lib/business/auth";
import { connectDb } from "@/lib/db";
import { BusinessGoal } from "@/lib/business/models";
import { logBusinessAudit } from "@/lib/business/audit";
import { businessError, businessOk, clientMeta } from "@/lib/business/http";
import { BusinessError } from "@/lib/business/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const patchSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  description: z.string().max(3000).optional(),
  status: z.enum(["draft", "active", "completed", "missed", "cancelled"]).optional(),
  progressPercent: z.number().min(0).max(100).optional(),
  ownerUserId: z.string().nullable().optional(),
});

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const actor = await requireBusinessSession();
    if (!mongoose.Types.ObjectId.isValid(params.id)) throw new BusinessError(400, "Invalid goal id");
    const patch = patchSchema.parse(await request.json());
    await connectDb();
    const goal = await BusinessGoal.findById(params.id);
    if (!goal) throw new BusinessError(404, "Goal not found");
    if (goal.projectId) await requireProjectAccess(actor, String(goal.projectId), ["project_owner", "project_lead"]);
    await BusinessGoal.updateOne({ _id: params.id }, { $set: patch });
    await logBusinessAudit(actor, "goal.updated", {
      entityType: "goal",
      entityId: params.id,
      projectId: goal.projectId ? String(goal.projectId) : null,
      meta: patch,
      ...clientMeta(request),
    });
    return businessOk({ ok: true });
  } catch (error) {
    return businessError(error);
  }
}
