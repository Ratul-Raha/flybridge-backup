import { redirect } from "next/navigation";
import { getBusinessSession } from "@/lib/business/auth";
import { LoginView } from "@/components/business/login-form";

export const dynamic = "force-dynamic";

export default async function BusinessLoginPage() {
  const actor = await getBusinessSession();
  if (actor && !actor.mustChangePassword) redirect("/business");
  return <LoginView />;
}
