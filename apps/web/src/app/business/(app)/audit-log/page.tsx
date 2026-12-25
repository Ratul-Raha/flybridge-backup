import { redirect } from "next/navigation";
import { requireBusinessSession } from "@/lib/business/auth";
import { AuditClient } from "@/components/business/audit-client";

export const dynamic = "force-dynamic";

export default async function BusinessAuditLogPage() {
  const actor = await requireBusinessSession();
  if (actor.globalRole !== "super_admin") redirect("/business");
  return <AuditClient />;
}
