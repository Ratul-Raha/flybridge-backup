import { NextRequest } from "next/server";
import mongoose from "mongoose";
import { requireBusinessSession, requireProjectAccess } from "@/lib/business/auth";
import { connectDb } from "@/lib/db";
import { BusinessProjectMember } from "@/lib/business/models";
import { logBusinessAudit } from "@/lib/business/audit";
import { businessError, businessOk, clientMeta } from "@/lib/business/http";
import { BusinessError } from "@/lib/business/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function DELETE(request: NextRequest, { params }: { params: { id: string; memberId: string } }) {
  try {
    const actor = await requireBusinessSession();
    if (!mongoose.Types.ObjectId.isValid(params.id) || !mongoose.Types.ObjectId.isValid(params.memberId)) {
      throw new BusinessError(400, "Invalid id");
    }
    await requireProjectAccess(actor, params.id, ["project_owner", "project_lead"]);
    await connectDb();
    await BusinessProjectMember.updateOne(
      { _id: params.memberId, projectId: params.id },
      { $set: { removedAt: new Date() } }
    );
    await logBusinessAudit(actor, "project.member_removed", {
      entityType: "project_member",
      entityId: params.memberId,
      projectId: params.id,
      ...clientMeta(request),
    });
    return businessOk({ ok: true });
  } catch (error) {
    return businessError(error);
  }
}
