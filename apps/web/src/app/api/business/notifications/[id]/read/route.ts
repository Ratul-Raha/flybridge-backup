import { NextRequest } from "next/server";
import mongoose from "mongoose";
import { requireBusinessSession } from "@/lib/business/auth";
import { connectDb } from "@/lib/db";
import { BusinessNotification } from "@/lib/business/models";
import { businessError, businessOk } from "@/lib/business/http";
import { BusinessError } from "@/lib/business/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(_request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const actor = await requireBusinessSession();
    if (!mongoose.Types.ObjectId.isValid(params.id)) throw new BusinessError(400, "Invalid notification id");
    await connectDb();
    await BusinessNotification.updateOne(
      { _id: params.id, userId: actor.userId },
      { $set: { isRead: true, readAt: new Date() } }
    );
    return businessOk({ ok: true });
  } catch (error) {
    return businessError(error);
  }
}
