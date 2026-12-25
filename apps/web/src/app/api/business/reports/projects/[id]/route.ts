import { NextRequest } from "next/server";
import mongoose from "mongoose";
import { requireBusinessSession, requireProjectAccess } from "@/lib/business/auth";
import { getProjectReport } from "@/lib/business/reports";
import { businessError, businessOk } from "@/lib/business/http";
import { BusinessError } from "@/lib/business/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const actor = await requireBusinessSession();
    if (!mongoose.Types.ObjectId.isValid(params.id)) throw new BusinessError(400, "Invalid project id");
    await requireProjectAccess(actor, params.id);
    const report = await getProjectReport(params.id);
    if (!report) throw new BusinessError(404, "Project not found");
    return businessOk(report);
  } catch (error) {
    return businessError(error);
  }
}
