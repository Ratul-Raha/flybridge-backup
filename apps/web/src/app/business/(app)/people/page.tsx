import { requireBusinessSession } from "@/lib/business/auth";
import { PeopleClient } from "@/components/business/people-client";

export const dynamic = "force-dynamic";

export default async function BusinessPeoplePage() {
  const actor = await requireBusinessSession();
  return <PeopleClient isSuperAdmin={actor.globalRole === "super_admin"} />;
}
