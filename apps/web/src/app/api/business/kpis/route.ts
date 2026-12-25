import { NextRequest } from "next/server";
import { z } from "zod";
import mongoose from "mongoose";
import { requireBusinessSession } from "@/lib/business/auth";
import { connectDb } from "@/lib/db";
import { BusinessKpiDefinition, BusinessKpiEntry } from "@/lib/business/models";
import { createKpi, getVisibleProjectIds } from "@/lib/business/actions";
import { businessError, businessOk, clientMeta } from "@/lib/business/http";
import { BusinessError } from "@/lib/business/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const createSchema = z.object({
  projectId: z.string().nullable().optional(),
  title: z.string().min(1).max(200),
  description: z.string().max(3000).optional(),
  category: z.string().max(60).optional(),
  unit: z.string().max(30).optional(),
  direction: z.enum(["higher_is_better", "lower_is_better", "target_exact"]).optional(),
  targetValue: z.number(),
  baselineValue: z.number().optional(),
  cadence: z.enum(["daily", "weekly", "monthly", "quarterly"]).optional(),
  quarter: z.string().optional(),
  ownerUserId: z.string().nullable().optional(),
  ownerPositionId: z.string().nullable().optional(),
  weight: z.number().min(1).max(10).optional(),
});

export async function GET(request: NextRequest) {
  try {
    const actor = await requireBusinessSession();
    await connectDb();
    const visible = await getVisibleProjectIds(actor);
    const filter: Record<string, unknown> = { status: "active" };
    if (visible !== null) filter.projectId = { $in: [...visible, null] };
    const projectId = request.nextUrl.searchParams.get("projectId");
    if (projectId) filter.projectId = projectId;
    const kpis = await BusinessKpiDefinition.find(filter).sort({ createdAt: -1 }).lean();
    const entries = kpis.length
      ? await BusinessKpiEntry.find({ kpiId: { $in: kpis.map((k) => String(k._id)) } })
          .sort({ updatedAt: -1 })
          .lean()
      : [];
    const latest = new Map<string, (typeof entries)[number]>();
    for (const e of entries) {
      const key = String(e.kpiId);
      if (!latest.has(key)) latest.set(key, e);
    }
    return businessOk(
      kpis.map((k) => ({ ...k, latestEntry: latest.get(String(k._id)) ?? null }))
    );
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
    const kpi = await createKpi(input, { ...actor, ...clientMeta(request) });
    return businessOk(kpi, 201);
  } catch (error) {
    return businessError(error);
  }
}
