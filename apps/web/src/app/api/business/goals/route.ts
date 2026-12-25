import { NextRequest } from "next/server";
import { z } from "zod";
import mongoose from "mongoose";
import { requireBusinessSession } from "@/lib/business/auth";
import { connectDb } from "@/lib/db";
import { BusinessGoal } from "@/lib/business/models";
import { createGoal, getVisibleProjectIds } from "@/lib/business/actions";
import { businessError, businessOk, clientMeta } from "@/lib/business/http";
import { BusinessError } from "@/lib/business/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const createSchema = z.object({
  projectId: z.string().nullable().optional(),
  title: z.string().min(1).max(200),
  description: z.string().max(3000).optional(),
  quarter: z.string().optional(),
  ownerUserId: z.string().nullable().optional(),
  startDate: z.string().nullable().optional(),
  endDate: z.string().nullable().optional(),
  status: z.string().optional(),
});

export async function GET(request: NextRequest) {
  try {
    const actor = await requireBusinessSession();
    await connectDb();
    const visible = await getVisibleProjectIds(actor);
    const filter: Record<string, unknown> = {};
    if (visible !== null) filter.projectId = { $in: [...visible, null] };
    const quarter = request.nextUrl.searchParams.get("quarter");
    if (quarter && quarter !== "all") filter.quarter = quarter;
    const goals = await BusinessGoal.find(filter).sort({ quarter: -1, createdAt: -1 }).lean();
    return businessOk(goals);
  } catch (error) {
    return businessError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const actor = await requireBusinessSession();
    const input = createSchema.parse(await request.json());
    if (input.projectId && !mongoose.Types.ObjectId.isValid(input.projectId)) {
      throw new BusinessError(400, "Invalid project id");
    }
    const goal = await createGoal(input, { ...actor, ...clientMeta(request) });
    return businessOk(goal, 201);
  } catch (error) {
    return businessError(error);
  }
}
