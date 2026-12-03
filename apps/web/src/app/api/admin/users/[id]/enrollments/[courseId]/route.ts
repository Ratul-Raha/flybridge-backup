import { NextResponse } from "next/server";
import { Types } from "mongoose";
import { connectDb } from "@/lib/db";
import { readSession } from "@/lib/auth/session";
import { User } from "@/lib/models/user";
import { CourseEnrollment } from "@/lib/models/enrollment";
import { CourseProgress } from "@/lib/models/course-progress";
import { revalidateUserDashboard } from "@/lib/dashboard/tags";

/**
 * Revokes a single user's access to a single course.
 *
 * Deletes the CourseEnrollment (which gates every access check via
 * `status: "active"`) plus the matching CourseProgress (quiz scores and any
 * issued certificate), so the course disappears cleanly from the user's
 * dashboard. The order record is intentionally left intact as a financial
 * history entry.
 */
export async function DELETE(
  _request: Request,
  { params }: { params: { id: string; courseId: string } }
) {
  const session = await readSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  if (!Types.ObjectId.isValid(params.courseId)) {
    return NextResponse.json({ error: "Invalid course id" }, { status: 400 });
  }

  try {
    await connectDb();

    const user = await User.findById(params.id);
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const enrollment = await CourseEnrollment.deleteMany({
      user: user._id,
      course: params.courseId,
    });
    await CourseProgress.deleteMany({
      user: user._id,
      course: params.courseId,
    });

    revalidateUserDashboard();

    return NextResponse.json({ ok: true, removed: enrollment.deletedCount ?? 0 });
  } catch (error) {
    console.error("admin/users/[id]/enrollments/[courseId] error", error);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
