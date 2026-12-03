import { NextResponse } from "next/server";
import { Types } from "mongoose";
import { connectDb } from "@/lib/db";
import { readSession } from "@/lib/auth/session";
import { Course } from "@/lib/models/course";
import { CourseEnrollment } from "@/lib/models/enrollment";
import { CourseProgress } from "@/lib/models/course-progress";
import { revalidateUserDashboard } from "@/lib/dashboard/tags";

type PopulatedUser = {
  _id: unknown;
  name?: string;
  email?: string;
  avatar?: string | null;
  phone?: string | null;
  subscription?: string;
};

export async function GET(
  _request: Request,
  { params }: { params: { id: string } }
) {
  const session = await readSession();
  if (!session || (session.role !== "admin" && session.role !== "moderator")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    await connectDb();
    const key = params.id;
    const isObjectId = Types.ObjectId.isValid(key);
    const course = await Course.findOne(
      isObjectId ? { _id: key } : { slug: key.toLowerCase() }
    );
    if (!course) {
      return NextResponse.json({ error: "Course not found" }, { status: 404 });
    }

    const [enrollments, progressDocs] = await Promise.all([
      CourseEnrollment.find({ course: course._id })
        .sort({ createdAt: -1 })
        .populate("user", "name email avatar phone subscription"),
      CourseProgress.find({ course: course._id }).lean(),
    ]);

    const progressByUser = new Map(
      progressDocs.map((p) => [String(p.user), p])
    );

    const allLessons = (course.modules ?? []).flatMap(
      (m) => m.lessons ?? []
    );
    const totalLessons = allLessons.length;
    const lessonDenominator = totalLessons > 0 ? totalLessons : 1;

    const members = enrollments.map((e) => {
      const u = (e.user ?? null) as PopulatedUser | null;
      const userId = u?._id ? String(u._id) : "";
      const p = userId ? progressByUser.get(userId) : undefined;
      const quizAvg = p?.overallPercentage ?? 0;
      const scores = (p?.quizScores ?? []) as {
        moduleIndex: number;
        lessonIndex: number;
        score: number;
      }[];
      const lessonsCompleted = scores.filter((s) => s.score >= 60).length;
      const lessonProgress = Math.min(
        Math.round((lessonsCompleted / lessonDenominator) * 100),
        100
      );
      const completedQuizzes = p?.completedQuizzes ?? scores.length;
      const totalQuizzes = p?.totalQuizzes ?? totalLessons;
      const completed = Boolean(p?.passed);
      const eligibleForCertificate = Boolean(
        p && p.passed && completedQuizzes === totalQuizzes
      );
      return {
        id: e._id.toString(),
        userId,
        name: u?.name ?? "Unknown member",
        email: u?.email ?? "—",
        phone: u?.phone ?? null,
        avatar: u?.avatar ?? null,
        subscription: u?.subscription ?? "free",
        status: e.status ?? "active",
        enrolledAt: e.createdAt,
        lessonsCompleted,
        totalLessons,
        lessonProgress,
        quizAvg,
        passed: Boolean(p?.passed),
        completedQuizzes,
        totalQuizzes,
        eligibleForCertificate,
        certificateIssued: Boolean(p?.certificateIssued),
        certificateDownloadedAt: p?.certificateDownloadedAt ?? null,
        certificateDownloadCount: p?.certificateDownloadCount ?? 0,
        completed,
      };
    });

    const total = members.length;
    const active = members.filter((m) => m.status === "active").length;
    const completedCount = members.filter((m) => m.completed).length;
    const certificates = members.filter((m) => m.certificateIssued).length;
    const certificatesDownloaded = members.filter(
      (m) => m.certificateDownloadCount > 0
    ).length;
    const avgLessonProgress = total
      ? Math.round(members.reduce((sum, m) => sum + m.lessonProgress, 0) / total)
      : 0;
    const avgQuizScore = total
      ? Math.round(members.reduce((sum, m) => sum + m.quizAvg, 0) / total)
      : 0;

    return NextResponse.json({
      course: {
        id: course._id.toString(),
        title: course.title,
        slug: course.slug,
        price: course.price ?? 0,
        currency: course.currency ?? "USD",
      },
      stats: {
        total,
        active,
        expired: total - active,
        completed: completedCount,
        certificates,
        certificatesDownloaded,
        avgLessonProgress,
        avgQuizScore,
      },
      members,
    });
  } catch (error) {
    console.error("course enrollments error", error);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}

/**
 * Bulk-removes members from a course: revokes each selected user's enrollment
 * plus their progress/certificate for this course. Order records are left
 * intact as financial history. Admin only.
 */
export async function DELETE(
  request: Request,
  { params }: { params: { id: string } }
) {
  const session = await readSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const body = await request.json().catch(() => null);
    const userIds: unknown = body?.userIds;
    if (!Array.isArray(userIds) || userIds.length === 0 || userIds.length > 1000) {
      return NextResponse.json(
        { error: "Select between 1 and 1000 members" },
        { status: 400 }
      );
    }

    await connectDb();
    const key = params.id;
    const isObjectId = Types.ObjectId.isValid(key);
    const course = await Course.findOne(
      isObjectId ? { _id: key } : { slug: key.toLowerCase() }
    );
    if (!course) {
      return NextResponse.json({ error: "Course not found" }, { status: 404 });
    }

    const ids = [...new Set(userIds.map(String))];
    const enrollment = await CourseEnrollment.deleteMany({
      course: course._id,
      user: { $in: ids },
    });
    await CourseProgress.deleteMany({
      course: course._id,
      user: { $in: ids },
    });

    revalidateUserDashboard();

    return NextResponse.json({ ok: true, removed: enrollment.deletedCount ?? 0 });
  } catch (error) {
    console.error("course enrollments DELETE error", error);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
