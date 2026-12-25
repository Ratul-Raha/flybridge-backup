import { requireBusinessSession } from "@/lib/business/auth";
import { connectDb } from "@/lib/db";
import { BusinessNotification } from "@/lib/business/models";
import { businessError, businessOk } from "@/lib/business/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST() {
  try {
    const actor = await requireBusinessSession();
    await connectDb();
    await BusinessNotification.updateMany(
      { userId: actor.userId, isRead: false },
      { $set: { isRead: true, readAt: new Date() } }
    );
    return businessOk({ ok: true });
  } catch (error) {
    return businessError(error);
  }
}
