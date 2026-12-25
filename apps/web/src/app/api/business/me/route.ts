import { requireBusinessSession } from "@/lib/business/auth";
import { businessError, businessOk } from "@/lib/business/http";
import { connectDb } from "@/lib/db";
import { BusinessNotification } from "@/lib/business/models";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const actor = await requireBusinessSession();
    await connectDb();
    const unreadCount = await BusinessNotification.countDocuments({ userId: actor.userId, isRead: false });
    return businessOk({ ...actor, unreadCount });
  } catch (error) {
    return businessError(error);
  }
}
