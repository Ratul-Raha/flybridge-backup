import { NextRequest, NextResponse } from "next/server";
import { connectDb } from "@/lib/db";
import { readSession } from "@/lib/auth/session";
import { revalidateCourseListings } from "@/lib/course-cache";
import { deleteMediaRefs } from "@/lib/storage";
import { Course, isCourseCategory } from "@/lib/models/course";
import { CourseEnrollment } from "@/lib/models/enrollment";
import { sanitizePrices } from "@/lib/pricing";
import { parseCourseDiscount } from "@/lib/course-discount";
import { emitEvent } from "@/lib/events/emit";

type EditSession = { role: string; userId?: string; name?: string; email?: string } | null;

function isManager(session: EditSession) {
  return session && (session.role === "admin" || session.role === "moderator");
}

const COURSE_FIELD_LABELS: Record<string, string> = {
  title: "Title",
  slug: "Slug",
  badge: "Badge",
  category: "Category",
  subtitle: "Subtitle",
  description: "Description",
  level: "Level",
  language: "Language",
  pace: "Pace",
  price: "Price",
  currency: "Currency",
  prices: "Prices",
  discount: "Discount",
  waitlistEnabled: "Waitlist enabled",
  wishlistDiscountPercent: "Wishlist discount",
  image: "Image",
  published: "Published",
  featured: "Featured",
  upcoming: "Upcoming",
  certificateEnabled: "Certificate enabled",
  guidelinePdfUrl: "Guideline PDF",
  modules: "Modules",
  books: "Books",
};

function actorFor(session: EditSession, userId?: string) {
  return session
    ? { name: session.name, email: session.email, userId: userId ?? session.userId }
    : undefined;
}

/** Every media reference a course holds: cover image, lesson videos/PDFs, book
 *  PDFs and the guideline PDF. Used to delete assets that are removed or when
 *  the course is deleted, so S3 doesn't accumulate orphans. */
function collectCourseMediaRefs(course: {
  image?: string | null;
  guidelinePdfUrl?: string | null;
  modules?: {
    lessons?: { videoUrl?: string | null; thumbnailUrl?: string | null; pdfUrl?: string | null }[];
  }[];
  books?: { pdfUrl?: string | null }[];
}): string[] {
  const refs: string[] = [];
  if (course.image) refs.push(course.image);
  if (course.guidelinePdfUrl) refs.push(course.guidelinePdfUrl);
  for (const m of course.modules ?? []) {
    for (const l of m.lessons ?? []) {
      if (l.videoUrl) refs.push(l.videoUrl);
      if (l.thumbnailUrl) refs.push(l.thumbnailUrl);
      if (l.pdfUrl) refs.push(l.pdfUrl);
    }
  }
  for (const b of course.books ?? []) {
    if (b.pdfUrl) refs.push(b.pdfUrl);
  }
  return refs;
}

function eq(a: unknown, b: unknown): boolean {
  if (a instanceof Date && b instanceof Date) return a.getTime() === b.getTime();
  return String(a ?? "") === String(b ?? "");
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

    const before: Record<string, unknown> = {};
    for (const key of Object.keys(COURSE_FIELD_LABELS)) before[key] = course.get(key);
    const beforeMediaRefs = collectCourseMediaRefs(course);

    if (typeof body.title === "string" && body.title.trim()) {
      course.title = body.title.trim();
    }
    if (typeof body.slug === "string" && body.slug.trim()) {
      const raw = body.slug.trim().toLowerCase();
      const clash = await Course.findOne({ slug: raw, _id: { $ne: course._id } });
      if (clash) {
        return NextResponse.json({ error: `Slug "${raw}" is already in use` }, { status: 409 });
      }
      course.slug = raw;
    }
    for (const field of [
      "badge",
      "subtitle",
      "description",
      "level",
      "language",
      "pace",
    ] as const) {
      if (typeof body[field] === "string") course[field] = body[field].trim();
    }
    if (body.category === null || body.category === "") {
      course.category = null as unknown as typeof course.category;
    } else if (isCourseCategory(body.category)) {
      course.category = body.category;
    } else if (body.category !== undefined) {
      return NextResponse.json({ error: "Invalid category" }, { status: 400 });
    }
    if (typeof body.price === "number") course.price = Math.max(0, body.price);
    if (typeof body.currency === "string" && body.currency.trim()) {
      course.currency = body.currency.trim();
    }
    const prices = sanitizePrices(body.prices);
    if (prices) course.prices = prices;
    if (body.discount !== undefined) {
      const discount = parseCourseDiscount(body.discount);
      const base = prices?.BDT ?? course.prices?.BDT;
      if (discount.active) {
        // An offer with no price, no window that makes sense, or a price at or
        // above the full price is not a discount. Refuse it here so the editor
        // can say so, rather than saving something that quietly shows full price.
        if (discount.price <= 0) {
          return NextResponse.json(
            { error: "Enter a discounted price before turning the discount on" },
            { status: 400 }
          );
        }
        if (discount.startsAt && discount.endsAt && discount.endsAt < discount.startsAt) {
          return NextResponse.json(
            { error: "The discount end date must be after its start date" },
            { status: 400 }
          );
        }
        if (typeof base === "number" && base > 0 && discount.price >= base) {
          return NextResponse.json(
            { error: "The discounted price must be lower than the original price" },
            { status: 400 }
          );
        }
      }
      course.discount = discount as typeof course.discount;
    }
    if (typeof body.waitlistEnabled === "boolean") course.waitlistEnabled = body.waitlistEnabled;
    if (typeof body.wishlistDiscountPercent === "number") {
      course.wishlistDiscountPercent = Math.max(
        0,
        Math.min(100, body.wishlistDiscountPercent)
      );
    }
    if (typeof body.image === "string") course.image = body.image.trim() || undefined;
    if (typeof body.published === "boolean") course.published = body.published;
    if (typeof body.featured === "boolean") course.featured = body.featured;
    if (typeof body.upcoming === "boolean") course.upcoming = body.upcoming;
    if (typeof body.certificateEnabled === "boolean") course.certificateEnabled = body.certificateEnabled;
    if (typeof body.reviewGateEnabled === "boolean") course.reviewGateEnabled = body.reviewGateEnabled;
    if (typeof body.reviewGateFreeLessons === "number") {
      course.reviewGateFreeLessons = Math.max(0, Math.floor(body.reviewGateFreeLessons));
    }
    if (typeof body.guidelinePdfUrl === "string") {
      course.guidelinePdfUrl = body.guidelinePdfUrl.trim() || undefined;
    }
    if (Array.isArray(body.modules)) {
      course.modules = body.modules as typeof course.modules;
    }
    if (Array.isArray(body.books)) {
      course.books = body.books as typeof course.books;
    }

    await course.save();

    // Delete any media that was removed or replaced by this edit.
    const afterMediaRefs = collectCourseMediaRefs(course);
    const removedMedia = beforeMediaRefs.filter((ref) => !afterMediaRefs.includes(ref));
    if (removedMedia.length > 0) {
      await deleteMediaRefs(removedMedia);
    }

    revalidateCourseListings(
      typeof before.slug === "string" ? before.slug : undefined,
      course.slug,
    );
    const changedFields = Object.keys(COURSE_FIELD_LABELS)
      .filter((key) => key in body && !eq(before[key], course.get(key)))
      .map((key) => COURSE_FIELD_LABELS[key]);
    await emitEvent("course.updated", {
      course: { id: course._id.toString(), slug: course.slug, title: course.title },
      actor: actorFor(session),
      changedFields,
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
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
