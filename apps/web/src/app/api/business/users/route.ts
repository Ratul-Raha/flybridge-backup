import { NextRequest } from "next/server";
import { z } from "zod";
import { requireSuperAdmin } from "@/lib/business/auth";
import { connectDb } from "@/lib/db";
import { BusinessUser } from "@/lib/business/models";
import { createBusinessUser, ensureDefaultPositions } from "@/lib/business/actions";
import { businessError, businessOk, clientMeta } from "@/lib/business/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const createSchema = z.object({
  name: z.string().min(1).max(120),
  email: z.string().email().max(200),
  password: z.string().min(8, "Password must be at least 8 characters"),
  title: z.string().max(120).optional(),
  globalRole: z.enum(["super_admin", "member"]).optional(),
});

export async function GET() {
  try {
    await requireSuperAdmin();
    await connectDb();
    const users = await BusinessUser.find()
      .select("name email title globalRole status mustChangePassword lastLoginAt createdAt")
      .sort({ createdAt: -1 })
      .lean();
    return businessOk(users);
  } catch (error) {
    return businessError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const actor = await requireSuperAdmin();
    const input = createSchema.parse(await request.json());
    await ensureDefaultPositions();
    const user = await createBusinessUser(input, { ...actor, ...clientMeta(request) });
    if (!user) throw new Error("Could not create user");
    return businessOk(
      { _id: user._id, name: user.name, email: user.email, globalRole: user.globalRole },
      201
    );
  } catch (error) {
    return businessError(error);
  }
}
