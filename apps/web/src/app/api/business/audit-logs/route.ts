import { NextRequest } from "next/server";
import { requireSuperAdmin } from "@/lib/business/auth";
import { connectDb } from "@/lib/db";
import { BusinessAuditLog } from "@/lib/business/models";
import { businessError, businessOk } from "@/lib/business/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    await requireSuperAdmin();
    await connectDb();
    const filter: Record<string, unknown> = {};
    const action = request.nextUrl.searchParams.get("action");
    if (action && action !== "all") filter.action = action;
    const projectId = request.nextUrl.searchParams.get("projectId");
    if (projectId && projectId !== "all") filter.projectId = projectId;
    const logs = await BusinessAuditLog.find(filter).sort({ createdAt: -1 }).limit(150).lean();
    return businessOk(logs);
  } catch (error) {
    return businessError(error);
  }
}
