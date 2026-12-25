import { NextRequest } from "next/server";
import mongoose from "mongoose";
import { z } from "zod";
import { requireBusinessSession, requireProjectAccess } from "@/lib/business/auth";
import { connectDb } from "@/lib/db";
import { BusinessKpiDefinition } from "@/lib/business/models";
import { logBusinessAudit } from "@/lib/business/audit";
import { businessError, businessOk, clientMeta } from "@/lib/business/http";
import { BusinessError } from "@/lib/business/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const patchSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  description: z.string().max(3000).optional(),
  targetValue: z.number().optional(),
  status: z.enum(["active", "archived"]).optional(),
  ownerUserId: z.string().nullable().optional(),
  cadence: z.enum(["daily", "weekly", "monthly", "quarterly"]).optional(),
});

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const actor = await requireBusinessSession();
    if (!mongoose.Types.ObjectId.isValid(params.id)) throw new BusinessError(400, "Invalid KPI id");
    const patch = patchSchema.parse(await request.json());
    await connectDb();
    const kpi = await BusinessKpiDefinition.findById(params.id);
    if (!kpi) throw new BusinessError(404, "KPI not found");
    if (kpi.projectId) await requireProjectAccess(actor, String(kpi.projectId), ["project_owner", "project_lead"]);
    await BusinessKpiDefinition.updateOne({ _id: params.id }, { $set: patch });
    await logBusinessAudit(actor, "kpi.updated", {
      entityType: "kpi",
      entityId: params.id,
      projectId: kpi.projectId ? String(kpi.projectId) : null,
      meta: patch,
      ...clientMeta(request),
    });
    return businessOk({ ok: true });
  } catch (error) {
    return businessError(error);
  }
}
