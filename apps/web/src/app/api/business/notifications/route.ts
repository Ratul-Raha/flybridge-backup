import { requireBusinessSession } from "@/lib/business/auth";
import { connectDb } from "@/lib/db";
import { BusinessNotification } from "@/lib/business/models";
import { businessError, businessOk } from "@/lib/business/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const actor = await requireBusinessSession();
    await connectDb();
    const [items, unreadCount] = await Promise.all([
      BusinessNotification.find({ userId: actor.userId }).sort({ createdAt: -1 }).limit(100).lean(),
      BusinessNotification.countDocuments({ userId: actor.userId, isRead: false }),
    ]);
    return businessOk({ items, unreadCount });
  } catch (error) {
    return businessError(error);
  }
}
