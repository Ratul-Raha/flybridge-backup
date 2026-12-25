import { NextRequest } from "next/server";
import { z } from "zod";
import { connectDb } from "@/lib/db";
import { requireBusinessSession } from "@/lib/business/auth";
import { BusinessUser } from "@/lib/business/models";
import { hashPassword, verifyPassword } from "@/lib/business/password";
import { businessError, businessOk, clientMeta } from "@/lib/business/http";
import { logBusinessAudit } from "@/lib/business/audit";
import { BusinessError } from "@/lib/business/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8, "New password must be at least 8 characters"),
});

export async function POST(request: NextRequest) {
  try {
    const actor = await requireBusinessSession();
    const { currentPassword, newPassword } = schema.parse(await request.json());
    await connectDb();
    const user = await BusinessUser.findById(actor.userId);
    if (!user) throw new BusinessError(404, "User not found");
    if (!verifyPassword(currentPassword, user.passwordHash)) {
      throw new BusinessError(400, "Current password is incorrect");
    }
    user.passwordHash = hashPassword(newPassword);
    user.mustChangePassword = false;
    user.passwordChangedAt = new Date();
    user.updatedBy = actor.userId;
    await user.save();
    await logBusinessAudit(actor, "auth.password_changed", {
      entityType: "business_user",
      entityId: actor.userId,
      ...clientMeta(request),
    });
    return businessOk({ ok: true });
  } catch (error) {
    return businessError(error);
  }
}
