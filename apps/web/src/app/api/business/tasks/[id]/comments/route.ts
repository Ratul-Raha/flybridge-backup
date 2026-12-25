import { NextRequest } from "next/server";
import mongoose from "mongoose";
import { z } from "zod";
import { requireBusinessSession } from "@/lib/business/auth";
import { connectDb } from "@/lib/db";
import { BusinessTaskComment, BusinessUser } from "@/lib/business/models";
import { addTaskComment } from "@/lib/business/actions";
import { businessError, businessOk, clientMeta } from "@/lib/business/http";
import { BusinessError } from "@/lib/business/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_request: NextRequest, { params }: { params: { id: string } }) {
  try {
    await requireBusinessSession();
    if (!mongoose.Types.ObjectId.isValid(params.id)) throw new BusinessError(400, "Invalid task id");
    await connectDb();
    const comments = await BusinessTaskComment.find({ taskId: params.id }).sort({ createdAt: 1 }).lean();
    const users = await BusinessUser.find({ _id: { $in: comments.map((c) => String(c.authorUserId)) } })
      .select("name email")
      .lean();
    return businessOk(
      comments.map((c) => ({
        ...c,
        author: users.find((u) => String(u._id) === String(c.authorUserId)) ?? null,
      }))
    );
  } catch (error) {
    return businessError(error);
  }
}

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const actor = await requireBusinessSession();
    if (!mongoose.Types.ObjectId.isValid(params.id)) throw new BusinessError(400, "Invalid task id");
    const { body } = z.object({ body: z.string().min(1).max(4000) }).parse(await request.json());
    const comment = await addTaskComment(params.id, body.trim(), { ...actor, ...clientMeta(request) });
    return businessOk(comment, 201);
  } catch (error) {
    return businessError(error);
  }
}
