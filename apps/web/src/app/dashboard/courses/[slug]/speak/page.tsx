import Link from "next/link";
import type { Metadata } from "next";
import { getQaPack } from "@/lib/spoken-english/qa/content";
import { toPublicLessons } from "@/lib/spoken-english/qa/schema";

export const metadata: Metadata = {
  title: "Speaking practice | FlyBridge",
};

export default async function SpeakIndexPage({ params }: { params: { slug: string } }) {
  const pack = await getQaPack();
  const lessons = toPublicLessons(pack);

  return (
    <main className="mx-auto max-w-3xl p-6">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-700">
        Easy &amp; Smart Spoken English
      </p>
      <h1 className="mt-2 text-2xl font-bold text-slate-900">Speaking practice</h1>
      <p className="mt-2 text-sm text-slate-600">
        Unit {String(pack.unit).padStart(2, "0")} · {pack.title}. Listen to the teacher, answer out
        loud, and get feedback one question at a time.
      </p>
      <ul className="mt-6 grid gap-3 sm:grid-cols-2">
        {lessons.map((lesson) => (
          <li key={lesson.lesson}>
            <Link
              href={`/dashboard/courses/${encodeURIComponent(params.slug)}/speak/u01-l${String(
                lesson.lesson
              ).padStart(2, "0")}`}
              className="block rounded-xl border bg-white p-4 transition hover:border-emerald-400 hover:shadow-sm"
            >
              <span className="text-xs font-semibold text-emerald-700">Lesson {lesson.lesson}</span>
              <span className="mt-1 block font-medium text-slate-900">{lesson.title}</span>
              <span className="mt-1 block text-xs text-slate-500">
                {lesson.items.length} questions
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
