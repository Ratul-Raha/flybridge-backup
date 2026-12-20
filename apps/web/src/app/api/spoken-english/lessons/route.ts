import { NextResponse } from "next/server";
import { readSession } from "@/lib/auth/session";
import { listLessons } from "@/lib/spoken-english/content";

export async function GET() {
  try {
  const session = await readSession();
  if (!session?.userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

    const lessons = await listLessons();
    return NextResponse.json({ lessons });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to list lessons" },
      { status: 500 }
    );
  }
}
