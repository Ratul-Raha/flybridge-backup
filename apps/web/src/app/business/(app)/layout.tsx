import { redirect } from "next/navigation";
import { getBusinessSession } from "@/lib/business/auth";
import { BusinessShell } from "@/components/business/business-shell";
import { connectDb } from "@/lib/db";
import { BusinessNotification } from "@/lib/business/models";

export const dynamic = "force-dynamic";

export default async function BusinessAppLayout({ children }: { children: React.ReactNode }) {
  const actor = await getBusinessSession();
  if (!actor) redirect("/business/login");
  await connectDb();
  const unreadCount = await BusinessNotification.countDocuments({ userId: actor.userId, isRead: false });
  return (
    <BusinessShell
      actor={{
        name: actor.name,
        email: actor.email,
        globalRole: actor.globalRole,
        unreadCount,
      }}
    >
      {children}
    </BusinessShell>
  );
}
