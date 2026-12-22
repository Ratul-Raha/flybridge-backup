import { NextResponse } from "next/server";
import { readSession } from "@/lib/auth/session";
import { getQaPack } from "@/lib/spoken-english/qa/content";
import { toPublicLessons } from "@/lib/spoken-english/qa/schema";

export const runtime = "nodejs";

/** The pack with every answer key removed. */
export async function GET() {
  try {
    const session = await readSession();
    if (!session?.userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const pack = await getQaPack();
    return NextResponse.json(
      { unit: pack.unit, title: pack.title, lessons: toPublicLessons(pack) },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("spoken-english qa GET error", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load the speaking pack" },
      { status: 500 }
    );
  }
}
