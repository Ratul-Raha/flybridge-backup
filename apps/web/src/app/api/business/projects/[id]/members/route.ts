import { NextRequest } from "next/server";
import mongoose from "mongoose";
import { z } from "zod";
import { requireBusinessSession, requireProjectAccess } from "@/lib/business/auth";
import { connectDb } from "@/lib/db";
import { BusinessProjectMember, BusinessUser } from "@/lib/business/models";
import { assignProjectMember } from "@/lib/business/actions";
import { businessError, businessOk, clientMeta } from "@/lib/business/http";
import { BusinessError } from "@/lib/business/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({
  userId: z.string().min(1),
  positionId: z.string().optional(),
  positionName: z.string().max(80).optional(),
  projectRole: z.enum(["project_owner", "project_lead", "contributor", "viewer"]).optional(),
  isPrimaryOwner: z.boolean().optional(),
});

export async function GET(_request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const actor = await requireBusinessSession();
    if (!mongoose.Types.ObjectId.isValid(params.id)) throw new BusinessError(400, "Invalid project id");
    await requireProjectAccess(actor, params.id);
    await connectDb();
    const members = await BusinessProjectMember.find({ projectId: params.id, removedAt: null }).lean();
    const userIds = members.map((m) => String(m.userId));
    const users = await BusinessUser.find({ _id: { $in: userIds } })
      .select("name email title")
      .lean();
    return businessOk(
      members.map((m) => ({
        ...m,
        user: users.find((u) => String(u._id) === String(m.userId)) ?? null,
      }))
    );
  } catch (error) {
    return businessError(error);
  }
}

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const actor = await requireBusinessSession();
    if (!mongoose.Types.ObjectId.isValid(params.id)) throw new BusinessError(400, "Invalid project id");
    const input = schema.parse(await request.json());
    const member = await assignProjectMember(
      { ...input, projectId: params.id },
      { ...actor, ...clientMeta(request) }
    );
    return businessOk(member, 201);
  } catch (error) {
    return businessError(error);
  }
}
