import { NextResponse } from "next/server";
import { listLessons } from "@/lib/spoken-english/content";

export async function GET() {
  try {
    const lessons = await listLessons();
    return NextResponse.json({ lessons });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to list lessons" },
      { status: 500 }
    );
  }
}
