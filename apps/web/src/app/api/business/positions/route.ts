import { NextRequest } from "next/server";
import { z } from "zod";
import { requireBusinessSession } from "@/lib/business/auth";
import { connectDb } from "@/lib/db";
import { BusinessPosition } from "@/lib/business/models";
import { ensureDefaultPositions, getOrCreatePosition } from "@/lib/business/actions";
import { businessError, businessOk, clientMeta } from "@/lib/business/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireBusinessSession();
    await connectDb();
    await ensureDefaultPositions();
    const positions = await BusinessPosition.find().sort({ isSystem: -1, name: 1 }).lean();
    return businessOk(positions);
  } catch (error) {
    return businessError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const actor = await requireBusinessSession();
    const { name, description } = z
      .object({ name: z.string().min(1).max(80), description: z.string().max(300).optional() })
      .parse(await request.json());
    const pos = await getOrCreatePosition(name, { ...actor, ...clientMeta(request) });
    if (description) {
      await BusinessPosition.updateOne({ _id: pos._id }, { $set: { description } });
    }
    return businessOk(pos, 201);
  } catch (error) {
    return businessError(error);
  }
}
