import { NextRequest, NextResponse } from "next/server";
import { readSession } from "@/lib/auth/session";
import { getLesson } from "@/lib/spoken-english/content";
import { toPublicLesson, toPublicPrompts } from "@/lib/spoken-english/public";

export async function GET(
  _request: NextRequest,
  { params }: { params: { lessonId: string } }
) {
  try {
  const session = await readSession();
  if (!session?.userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

    const { lessonId } = params;
    const lesson = await getLesson(lessonId);
    if (!lesson) {
      return NextResponse.json({ error: "Lesson not found" }, { status: 404 });
    }
    return NextResponse.json({
      lesson: toPublicLesson(lesson),
      prompts: toPublicPrompts(lesson),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load lesson" },
      { status: 500 }
    );
  }
}
