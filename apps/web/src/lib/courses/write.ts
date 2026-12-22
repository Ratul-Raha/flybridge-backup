import "server-only";

import type { HydratedDocument } from "mongoose";
import { connectDb } from "@/lib/db";
import { Course, isCourseCategory, type CourseDoc } from "@/lib/models/course";
import { courseLookup } from "@/lib/courses/lookup";
import { sanitizePrices } from "@/lib/pricing";
import { parseCourseDiscount } from "@/lib/course-discount";
import { revalidateCourseListings } from "@/lib/course-cache";
import { deleteMediaRefs } from "@/lib/storage";
import { emitEvent } from "@/lib/events/emit";

/**
 * Shared course write layer. Both the admin HTTP routes (`/api/courses`,
 * `/api/courses/[id]`) and the MCP server (`/api/mcp`) go through these
 * functions, so a course created by Claude is byte-for-byte the same thing a
 * course created in the admin editor would be.
 */

/** A write that the caller should surface as an HTTP/tool error, not a crash. */
export class CourseWriteError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = "CourseWriteError";
    this.status = status;
  }
}

/** A loaded, savable course document. */
export type CourseDocument = HydratedDocument<CourseDoc>;

export type CourseActor = {
  userId?: string;
  name?: string;
  email?: string;
};

export const COURSE_FIELD_LABELS: Record<string, string> = {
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

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

const TOPIC_SKILLS = ["reading", "listening", "speaking", "writing", "general"] as const;

export function normalizeSkill(raw: unknown): string {
  return typeof raw === "string" && (TOPIC_SKILLS as readonly string[]).includes(raw)
    ? raw
    : "reading";
}

export function normalizeTopics(raw: unknown): {
  description: string;
  items: { skill: string; text: string }[];
} | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as { description?: unknown; items?: unknown };
  const description = typeof obj.description === "string" ? obj.description.trim() : "";
  const items = Array.isArray(obj.items)
    ? obj.items
        .map((t) => {
          const item = (t ?? {}) as { skill?: unknown; text?: unknown };
          const skill =
            typeof item.skill === "string" && (TOPIC_SKILLS as readonly string[]).includes(item.skill)
              ? item.skill
              : "reading";
          const text = typeof item.text === "string" ? item.text.trim() : "";
          return { skill, text };
        })
        .filter((t) => t.text)
    : [];
  return { description, items };
}

export type NormalizedLesson = {
  title: string;
  duration?: string;
  videoUrl?: string;
  thumbnailUrl?: string;
  pdfUrl?: string;
  content?: string;
  skill?: string;
  quiz?: boolean;
  freePreview?: boolean;
  topics?: { description: string; items: { skill: string; text: string }[] };
};

export type NormalizedModule = { title: string; lessons: NormalizedLesson[] };

export function normalizeModules(raw: unknown): NormalizedModule[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((m) => {
      const mod = (m ?? {}) as Record<string, unknown>;
      const title = typeof mod.title === "string" ? mod.title.trim() : "";
      const lessons = Array.isArray(mod.lessons)
        ? mod.lessons
            .map((l) => {
              const lesson = (l ?? {}) as Record<string, unknown>;
              const topics = normalizeTopics(lesson.topics);
              return {
                title: typeof lesson.title === "string" ? lesson.title.trim() : "",
                duration: typeof lesson.duration === "string" ? lesson.duration.trim() : "",
                videoUrl: typeof lesson.videoUrl === "string" ? lesson.videoUrl.trim() : "",
                thumbnailUrl:
                  typeof lesson.thumbnailUrl === "string" ? lesson.thumbnailUrl.trim() : "",
                pdfUrl: typeof lesson.pdfUrl === "string" ? lesson.pdfUrl.trim() : "",
                content: typeof lesson.content === "string" ? lesson.content.trim() : "",
                skill: normalizeSkill(lesson.skill),
                quiz: lesson.quiz !== false,
                freePreview: lesson.freePreview === true,
                ...(topics ? { topics } : {}),
              };
            })
            .filter((l) => l.title)
        : [];
      return { title, lessons };
    })
    .filter((m) => m.title || m.lessons.length > 0);
}

export function normalizeBooks(
  raw: unknown,
): { title: string; description: string; pdfUrl: string }[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((b) => {
      const book = (b ?? {}) as Record<string, unknown>;
      return {
        title: typeof book.title === "string" ? book.title.trim() : "",
        description: typeof book.description === "string" ? book.description.trim() : "",
        pdfUrl: typeof book.pdfUrl === "string" ? book.pdfUrl.trim() : "",
      };
    })
    .filter((b) => b.title && b.pdfUrl);
}

/** Every media reference a course holds: cover image, lesson videos/PDFs, book
 *  PDFs and the guideline PDF. Used to delete assets that are removed or when
 *  the course is deleted, so S3 doesn't accumulate orphans. */
export function collectCourseMediaRefs(course: {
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

function actorPayload(actor: CourseActor | undefined) {
  return actor ? { name: actor.name, email: actor.email, userId: actor.userId } : undefined;
}

/**
 * Create a course. `published` is never taken from the request body here —
 * callers decide explicitly (the HTTP route keeps the editor's flag, MCP
 * always creates unpublished and publishes through `publishCourse`).
 */
export async function createCourse(
  body: Record<string, unknown>,
  actor: CourseActor | undefined,
  options: { published?: boolean } = {},
): Promise<CourseDocument> {
  await connectDb();

  const title = typeof body.title === "string" ? body.title.trim() : "";
  if (!title) throw new CourseWriteError(400, "Title is required");

  const rawSlug =
    typeof body.slug === "string" && body.slug.trim() ? body.slug.trim() : slugify(title);
  const existing = await Course.findOne({ slug: rawSlug });
  if (existing) {
    throw new CourseWriteError(409, `A course with slug "${rawSlug}" already exists`);
  }

  const course = await Course.create({
    slug: rawSlug,
    title,
    badge: typeof body.badge === "string" ? body.badge.trim() : "",
    category: isCourseCategory(body.category) ? body.category : undefined,
    subtitle: typeof body.subtitle === "string" ? body.subtitle.trim() : "",
    description: typeof body.description === "string" ? body.description.trim() : "",
    level: typeof body.level === "string" ? body.level.trim() : "",
    language: typeof body.language === "string" ? body.language.trim() : "",
    pace: typeof body.pace === "string" ? body.pace.trim() : "",
    price: Math.max(0, Number(body.price) || 0),
    currency:
      typeof body.currency === "string" && body.currency.trim() ? body.currency.trim() : "USD",
    prices: sanitizePrices(body.prices),
    discount: parseCourseDiscount(body.discount),
    waitlistEnabled: body.waitlistEnabled === true,
    wishlistDiscountPercent: Math.max(
      0,
      Math.min(100, Number(body.wishlistDiscountPercent) || 0),
    ),
    image: typeof body.image === "string" ? body.image.trim() || undefined : undefined,
    published: options.published === true,
    featured: body.featured === true,
    upcoming: body.upcoming === true,
    certificateEnabled: body.certificateEnabled !== false,
    guidelinePdfUrl:
      typeof body.guidelinePdfUrl === "string" ? body.guidelinePdfUrl.trim() : "",
    modules: normalizeModules(body.modules),
    books: normalizeBooks(body.books),
    createdBy: actor?.userId,
  });

  revalidateCourseListings(course.slug);

  await emitEvent("course.created", {
    course: {
      id: course._id.toString(),
      slug: course.slug,
      title: course.title,
      badge: course.badge,
      price: course.price,
      image: course.image,
    },
    actor: actorPayload(actor),
  });

  return course;
}

/**
 * Apply a partial update to a loaded course document and persist it.
 * Handles slug clashes, discount sanity, media clean-up, cache revalidation
 * and the `course.updated` event.
 */
export async function updateCourse(
  course: CourseDocument,
  body: Record<string, unknown>,
  actor: CourseActor | undefined,
): Promise<{ changedFields: string[] }> {
  const before: Record<string, unknown> = {};
  for (const key of Object.keys(COURSE_FIELD_LABELS)) before[key] = course.get(key);
  const beforeMediaRefs = collectCourseMediaRefs(course);
  const beforeSlug = typeof before.slug === "string" ? before.slug : undefined;

  if (typeof body.title === "string" && body.title.trim()) {
    course.title = body.title.trim();
  }
  if (typeof body.slug === "string" && body.slug.trim()) {
    const raw = body.slug.trim().toLowerCase();
    const clash = await Course.findOne({ slug: raw, _id: { $ne: course._id } });
    if (clash) throw new CourseWriteError(409, `Slug "${raw}" is already in use`);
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
    throw new CourseWriteError(400, "Invalid category");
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
        throw new CourseWriteError(400, "Enter a discounted price before turning the discount on");
      }
      if (discount.startsAt && discount.endsAt && discount.endsAt < discount.startsAt) {
        throw new CourseWriteError(400, "The discount end date must be after its start date");
      }
      if (typeof base === "number" && base > 0 && discount.price >= base) {
        throw new CourseWriteError(
          400,
          "The discounted price must be lower than the original price",
        );
      }
    }
    course.discount = discount as typeof course.discount;
  }
  if (typeof body.waitlistEnabled === "boolean") course.waitlistEnabled = body.waitlistEnabled;
  if (typeof body.wishlistDiscountPercent === "number") {
    course.wishlistDiscountPercent = Math.max(0, Math.min(100, body.wishlistDiscountPercent));
  }
  if (typeof body.image === "string") course.image = body.image.trim() || undefined;
  if (typeof body.published === "boolean") course.published = body.published;
  if (typeof body.featured === "boolean") course.featured = body.featured;
  if (typeof body.upcoming === "boolean") course.upcoming = body.upcoming;
  if (typeof body.certificateEnabled === "boolean") {
    course.certificateEnabled = body.certificateEnabled;
  }
  if (typeof body.reviewGateEnabled === "boolean") {
    course.reviewGateEnabled = body.reviewGateEnabled;
  }
  if (typeof body.reviewGateFreeLessons === "number") {
    course.reviewGateFreeLessons = Math.max(0, Math.floor(body.reviewGateFreeLessons));
  }
  if (typeof body.guidelinePdfUrl === "string") {
    course.guidelinePdfUrl = body.guidelinePdfUrl.trim() || undefined;
  }
  if (Array.isArray(body.modules)) {
    course.modules = normalizeModules(body.modules) as typeof course.modules;
  }
  if (Array.isArray(body.books)) {
    course.books = normalizeBooks(body.books) as typeof course.books;
  }

  await course.save();

  // Delete any media that was removed or replaced by this edit.
  const afterMediaRefs = collectCourseMediaRefs(course);
  const removedMedia = beforeMediaRefs.filter((ref) => !afterMediaRefs.includes(ref));
  if (removedMedia.length > 0) {
    await deleteMediaRefs(removedMedia);
  }

  revalidateCourseListings(beforeSlug, course.slug);

  const changedFields = Object.keys(COURSE_FIELD_LABELS)
    .filter((key) => key in body && !eq(before[key], course.get(key)))
    .map((key) => COURSE_FIELD_LABELS[key]);

  await emitEvent("course.updated", {
    course: { id: course._id.toString(), slug: course.slug, title: course.title },
    actor: actorPayload(actor),
    changedFields,
  });

  return { changedFields };
}

/**
 * Flip a course live. Kept separate from create/update on purpose: a wrong
 * price or a video on the wrong lesson must never go live in the same call
 * that created it.
 */
export async function publishCourse(
  course: CourseDocument,
  actor: CourseActor | undefined,
): Promise<{ alreadyPublished: boolean }> {
  if (course.published) return { alreadyPublished: true };

  course.published = true;
  await course.save();
  revalidateCourseListings(course.slug);

  await emitEvent("course.updated", {
    course: { id: course._id.toString(), slug: course.slug, title: course.title },
    actor: actorPayload(actor),
    changedFields: [COURSE_FIELD_LABELS.published],
  });
  await emitEvent("course.launched", {
    course: {
      slug: course.slug,
      title: course.title,
      desc: course.subtitle || course.description || "",
      badge: course.badge ?? "",
      price: course.prices?.BDT ?? course.price ?? 0,
      image: course.image ?? "",
    },
  });

  return { alreadyPublished: false };
}

export type AssetTarget =
  | { kind: "image" }
  | { kind: "guidelinePdf" }
  | {
      kind: "lesson";
      moduleIndex: number;
      lessonIndex: number;
      field: "videoUrl" | "pdfUrl" | "thumbnailUrl";
    };

/**
 * Point one media slot of a course at an uploaded asset (an S3 `ref` or a
 * public URL). Nothing is uploaded here — the caller gets a `ref` from
 * `create_upload_url` (or hands over a URL) and this attaches it.
 */
export async function attachAsset(
  course: CourseDocument,
  target: AssetTarget,
  ref: string,
  actor: CourseActor | undefined,
): Promise<{ path: string }> {
  const value = ref.trim();
  if (!value) throw new CourseWriteError(400, "An asset ref or URL is required");

  const beforeMediaRefs = collectCourseMediaRefs(course);
  let path: string;

  if (target.kind === "image") {
    course.image = value;
    path = "image";
  } else if (target.kind === "guidelinePdf") {
    course.guidelinePdfUrl = value;
    path = "guidelinePdfUrl";
  } else {
    const mod = course.modules?.[target.moduleIndex];
    const lesson = mod?.lessons?.[target.lessonIndex];
    if (!lesson) {
      throw new CourseWriteError(
        404,
        `No lesson at module ${target.moduleIndex}, lesson ${target.lessonIndex}`,
      );
    }
    lesson[target.field] = value;
    path = `modules[${target.moduleIndex}].lessons[${target.lessonIndex}].${target.field}`;
  }

  await course.save();

  const afterMediaRefs = collectCourseMediaRefs(course);
  const removedMedia = beforeMediaRefs.filter((r) => !afterMediaRefs.includes(r));
  if (removedMedia.length > 0) await deleteMediaRefs(removedMedia);

  revalidateCourseListings(course.slug);

  await emitEvent("course.updated", {
    course: { id: course._id.toString(), slug: course.slug, title: course.title },
    actor: actorPayload(actor),
    changedFields: [target.kind === "lesson" ? "Lessons" : COURSE_FIELD_LABELS[path] ?? path],
  });

  return { path };
}

/** Resolve a course by id or slug for the MCP tools. */
export async function findCourseForWrite(identifier: string): Promise<CourseDocument | null> {
  await connectDb();
  const lookup = courseLookup(identifier);
  if (lookup.id) {
    const byId = await Course.findById(lookup.id);
    if (byId) return byId;
  }
  return Course.findOne({ slug: lookup.slug });
}
