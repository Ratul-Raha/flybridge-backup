import mongoose from "mongoose";
import { notFound, redirect } from "next/navigation";
import { requireBusinessSession, requireProjectAccess } from "@/lib/business/auth";
import { ProjectDetailClient } from "@/components/business/project-detail-client";

export const dynamic = "force-dynamic";

export default async function BusinessProjectPage({ params }: { params: { projectId: string } }) {
  if (!mongoose.Types.ObjectId.isValid(params.projectId)) notFound();
  const actor = await requireBusinessSession();
  try {
    await requireProjectAccess(actor, params.projectId);
  } catch {
    redirect("/business/projects");
  }
  return <ProjectDetailClient projectId={params.projectId} />;
}
