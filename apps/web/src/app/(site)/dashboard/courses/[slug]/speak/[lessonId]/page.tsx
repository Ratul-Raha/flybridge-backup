import { notFound } from "next/navigation";
import { SpokenEnglishQaSimulator } from "@/components/spoken-english/qa-simulator";
import { getQaPack } from "@/lib/spoken-english/qa/content";

export default async function SpeakLessonPage({
  params,
}: {
  params: { slug: string; lessonId: string };
}) {
  const { slug, lessonId } = params;
  const match = /(\d+)\s*$/.exec(lessonId);
  const lessonNumber = match ? Number(match[1]) : NaN;

  const pack = await getQaPack();
  if (!pack.items.some((item) => item.lesson === lessonNumber)) notFound();

  return (
    <main className="min-h-screen bg-slate-50 py-6">
      <SpokenEnglishQaSimulator
        lessonId={lessonId}
        backHref={`/dashboard/courses/${encodeURIComponent(slug)}/speak`}
      />
    </main>
  );
}
