import Link from "next/link";
import type { Metadata } from "next";
import { listLessons } from "@/lib/spoken-english/content";

export const metadata: Metadata = {
  title: "Speaking practice | FlyBridge",
};

export default async function SpeakIndexPage({ params }: { params: { slug: string } }) {
  const lessons = await listLessons();
  const unit = 1;
  const unitLessons = lessons.filter((l) => l.unit === unit);

  return (
    <main className="mx-auto max-w-3xl p-6">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-700">
        Easy &amp; Smart Spoken English
      </p>
      <h1 className="mt-2 text-2xl font-bold text-slate-900">Speaking practice</h1>
      <p className="mt-2 text-sm text-slate-600">
        Unit 01 · Hello, Me. Listen, speak, and get feedback one line at a time.
      </p>
      <ul className="mt-6 grid gap-3 sm:grid-cols-2">
        {unitLessons.map((lesson) => (
          <li key={lesson.id}>
            <Link
              href={`/dashboard/courses/${encodeURIComponent(params.slug)}/speak/${lesson.id}`}
              className="block rounded-xl border bg-white p-4 transition hover:border-emerald-400 hover:shadow-sm"
            >
              <span className="text-xs font-semibold text-emerald-700">Lesson {lesson.number}</span>
              <span className="mt-1 block font-medium text-slate-900">{lesson.title}</span>
            </Link>
          </li>
        ))}
      </ul>
      {unitLessons.length === 0 && (
        <p className="mt-6 text-sm text-slate-500">No speaking lessons are available yet.</p>
      )}
    </main>
  );
}
