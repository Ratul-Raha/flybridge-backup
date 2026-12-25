import { NextRequest } from "next/server";
import mongoose from "mongoose";
import { z } from "zod";
import { requireSuperAdmin } from "@/lib/business/auth";
import { connectDb } from "@/lib/db";
import { BusinessUser } from "@/lib/business/models";
import { hashPassword } from "@/lib/business/password";
import { logBusinessAudit } from "@/lib/business/audit";
import { businessError, businessOk, clientMeta } from "@/lib/business/http";
import { BusinessError } from "@/lib/business/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const patchSchema = z.object({
  name: z.string().min(1).max(120).optional(),
  title: z.string().max(120).optional(),
  status: z.enum(["active", "suspended"]).optional(),
  globalRole: z.enum(["super_admin", "member"]).optional(),
  password: z.string().min(8).optional(),
  mustChangePassword: z.boolean().optional(),
});

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const actor = await requireSuperAdmin();
    if (!mongoose.Types.ObjectId.isValid(params.id)) throw new BusinessError(400, "Invalid user id");
    const patch = patchSchema.parse(await request.json());
    await connectDb();
    const user = await BusinessUser.findById(params.id);
    if (!user) throw new BusinessError(404, "User not found");
    const set: Record<string, unknown> = { updatedBy: actor.userId };
    for (const key of ["name", "title", "status", "globalRole", "mustChangePassword"] as const) {
      if (key in patch) set[key] = patch[key];
    }
    if (patch.password) {
      set.passwordHash = hashPassword(patch.password);
      set.passwordChangedAt = new Date();
      set.mustChangePassword = patch.mustChangePassword ?? true;
    }
    await BusinessUser.updateOne({ _id: params.id }, { $set: set });
    await logBusinessAudit(actor, "user.updated", {
      entityType: "business_user",
      entityId: params.id,
      meta: Object.fromEntries(Object.entries(set).filter(([k]) => k !== "passwordHash")),
      ...clientMeta(request),
    });
    return businessOk({ ok: true });
  } catch (error) {
    return businessError(error);
  }
}
