import { NextRequest } from "next/server";
import { z } from "zod";
import { requireBusinessSession } from "@/lib/business/auth";
import { connectDb } from "@/lib/db";
import { BusinessProject, BusinessProjectMember } from "@/lib/business/models";
import { createProject, ensureDefaultPositions, getVisibleProjectIds } from "@/lib/business/actions";
import { businessError, businessOk, clientMeta } from "@/lib/business/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const createSchema = z.object({
  name: z.string().min(1).max(160),
  code: z.string().max(20).optional(),
  description: z.string().max(2000).optional(),
  status: z.string().optional(),
  priority: z.string().optional(),
  ownerUserId: z.string().optional(),
  startDate: z.string().nullable().optional(),
  dueDate: z.string().nullable().optional(),
  tags: z.array(z.string()).optional(),
  color: z.string().optional(),
});

export async function GET(request: NextRequest) {
  try {
    const actor = await requireBusinessSession();
    await connectDb();
    const ids = await getVisibleProjectIds(actor);
    const filter: Record<string, unknown> = ids === null ? {} : { _id: { $in: ids } };
    const status = request.nextUrl.searchParams.get("status");
    if (status && status !== "all") filter.status = status;
    const projects = await BusinessProject.find(filter).sort({ updatedAt: -1 }).lean();
    const projectIds = projects.map((p) => String(p._id));
    const members = await BusinessProjectMember.find({
      projectId: { $in: projectIds },
      removedAt: null,
    }).lean();
    return businessOk(
      projects.map((p) => ({
        ...p,
        members: members.filter((m) => String(m.projectId) === String(p._id)),
      }))
    );
  } catch (error) {
    return businessError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const actor = await requireBusinessSession();
    const input = createSchema.parse(await request.json());
    await ensureDefaultPositions();
    const project = await createProject(input, { ...actor, ...clientMeta(request) });
    return businessOk(project, 201);
  } catch (error) {
    return businessError(error);
  }
}
