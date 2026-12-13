import { NextRequest, NextResponse } from "next/server";
import { connectDb } from "@/lib/db";
import { readSession } from "@/lib/auth/session";
import { revalidateCourseListings } from "@/lib/course-cache";
import { deleteMediaRefs } from "@/lib/storage";
import { Course } from "@/lib/models/course";
import { CourseEnrollment } from "@/lib/models/enrollment";
import { emitEvent } from "@/lib/events/emit";
import { CourseWriteError, collectCourseMediaRefs, updateCourse } from "@/lib/courses/write";

type EditSession = { role: string; userId?: string; name?: string; email?: string } | null;

function isManager(session: EditSession) {
  return session && (session.role === "admin" || session.role === "moderator");
}

function actorFor(session: EditSession) {
  return session
    ? { name: session.name, email: session.email, userId: session.userId }
    : undefined;
}

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  const session = await readSession();
  if (!isManager(session)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const body = await request.json();
    await connectDb();

    const course = await Course.findById(params.id);
    if (!course) {
      return NextResponse.json({ error: "Course not found" }, { status: 404 });
    }

    await updateCourse(course, body as Record<string, unknown>, actorFor(session));
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof CourseWriteError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("courses PATCH error", error);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}

export async function DELETE(_request: NextRequest, { params }: { params: { id: string } }) {
  const session = await readSession();
  if (!isManager(session)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    await connectDb();
    const course = await Course.findById(params.id);
    if (!course) {
      return NextResponse.json({ error: "Course not found" }, { status: 404 });
    }
    const mediaRefs = collectCourseMediaRefs(course);
    await CourseEnrollment.deleteMany({ course: course._id });
    revalidateCourseListings(course.slug);
    await Course.findByIdAndDelete(course._id);
    // Remove every image/video/PDF the course owned from storage.
    await deleteMediaRefs(mediaRefs);
    await emitEvent("course.deleted", {
      course: { id: course._id.toString(), slug: course.slug, title: course.title },
      actor: actorFor(session),
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("courses DELETE error", error);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
