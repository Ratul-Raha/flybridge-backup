import { NextRequest } from "next/server";
import { z } from "zod";
import { requireBusinessSession } from "@/lib/business/auth";
import { connectDb } from "@/lib/db";
import { BusinessKpiEntry } from "@/lib/business/models";
import { getVisibleProjectIds, recordKpiEntry } from "@/lib/business/actions";
import { businessError, businessOk, clientMeta } from "@/lib/business/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({
  kpiId: z.string().min(1),
  periodLabel: z.string().min(4).max(40),
  periodStart: z.string().optional(),
  periodEnd: z.string().optional(),
  actualValue: z.number(),
  note: z.string().max(2000).optional(),
  evidenceUrl: z.string().max(500).optional(),
});

export async function GET(request: NextRequest) {
  try {
    const actor = await requireBusinessSession();
    await connectDb();
    const visible = await getVisibleProjectIds(actor);
    const filter: Record<string, unknown> = {};
    if (visible !== null) filter.projectId = { $in: [...visible, null] };
    const kpiId = request.nextUrl.searchParams.get("kpiId");
    if (kpiId) filter.kpiId = kpiId;
    const entries = await BusinessKpiEntry.find(filter).sort({ updatedAt: -1 }).limit(200).lean();
    return businessOk(entries);
  } catch (error) {
    return businessError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const actor = await requireBusinessSession();
    const input = schema.parse(await request.json());
    const entry = await recordKpiEntry(input, { ...actor, ...clientMeta(request) });
    return businessOk(entry, 201);
  } catch (error) {
    return businessError(error);
  }
}
