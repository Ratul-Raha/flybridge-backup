import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { readSession } from "@/lib/auth/session";
import { DashboardGuide } from "@/components/dashboard/guide/dashboard-guide";

export const metadata: Metadata = {
  title: "Guide | FlyBridge",
};

export default async function DashboardGuidePage() {
  const session = await readSession();
  if (!session) redirect("/login");
  if (session.role !== "admin" && session.role !== "moderator") {
    redirect("/dashboard");
  }
  return <DashboardGuide role={session.role} />;
}
