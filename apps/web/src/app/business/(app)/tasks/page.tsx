import { requireBusinessSession } from "@/lib/business/auth";
import { TasksClient } from "@/components/business/tasks-client";

export const dynamic = "force-dynamic";

export default async function BusinessTasksPage() {
  const actor = await requireBusinessSession();
  return <TasksClient actorUserId={actor.userId} />;
}
