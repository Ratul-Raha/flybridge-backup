import { notFound } from "next/navigation";
import { SpokenEnglishSimulator } from "@/components/spoken-english/simulator";
import { getLesson } from "@/lib/spoken-english/content";

export default async function SpeakLessonPage({
  params,
}: {
  params: { slug: string; lessonId: string };
}) {
  const { lessonId } = params;
  const lesson = await getLesson(lessonId);
  if (!lesson) notFound();

  return (
    <main className="min-h-screen bg-slate-50 py-6">
      <SpokenEnglishSimulator lessonId={lessonId} />
    </main>
  );
}
