import "server-only";

import { Types } from "mongoose";
import { connectDb } from "@/lib/db";
import { REPORT_REGISTRY, type ReportName } from "@/lib/reporting";
import {
  Lead,
  LEAD_STATUSES,
  LEAD_SOURCES,
  LEAD_PRIORITIES,
} from "@/lib/models/lead";
import { serializeLead } from "@/lib/leads";
import { Course, type CourseDoc } from "@/lib/models/course";
import { courseLookup } from "@/lib/courses/lookup";
import { CourseEnrollment } from "@/lib/models/enrollment";
import { serverIdentity } from "@/lib/mcp/identity";
import type { McpAuth } from "@/lib/mcp/auth";

/**
 * Data access shared by the MCP tools and the MCP resources, so a resource and
 * the tool that answers the same question can never drift apart.
 */

export type LeadSearchArgs = {
  q?: string;
  status?: (typeof LEAD_STATUSES)[number];
  source?: (typeof LEAD_SOURCES)[number];
  priority?: (typeof LEAD_PRIORITIES)[number];
  owner?: string;
  followup?: "overdue" | "today" | "upcoming";
  page: number;
  perPage: number;
};

export function courseSummary(course: CourseDoc) {
  return {
    id: course._id.toString(),
    slug: course.slug,
    title: course.title,
    badge: course.badge ?? "",
    category: course.category ?? null,
    subtitle: course.subtitle ?? "",
    description: course.description ?? "",
    level: course.level ?? "",
    language: course.language ?? "",
    pace: course.pace ?? "",
    price: course.price ?? 0,
    currency: course.currency ?? "USD",
    prices: course.prices ?? {},
    published: course.published ?? false,
    featured: course.featured ?? false,
    upcoming: course.upcoming ?? false,
    image: course.image ?? null,
    guidelinePdfUrl: course.guidelinePdfUrl ?? "",
    modules: (course.modules ?? []).map((m, moduleIndex) => ({
      moduleIndex,
      title: m.title,
      lessons: (m.lessons ?? []).map((l, lessonIndex) => ({
        lessonIndex,
        title: l.title,
        duration: l.duration ?? "",
        videoUrl: l.videoUrl ?? "",
        thumbnailUrl: l.thumbnailUrl ?? "",
        pdfUrl: l.pdfUrl ?? "",
        content: l.content ?? "",
        skill: l.skill ?? "reading",
        quiz: l.quiz !== false,
        freePreview: l.freePreview === true,
      })),
    })),
    books: (course.books ?? []).map((b) => ({
      title: b.title,
      description: b.description ?? "",
      pdfUrl: b.pdfUrl,
    })),
  };
}

/** Every course including unpublished and upcoming ones, newest first. */
export async function listAllCourses(limit: number) {
  await connectDb();
  const courses = await Course.find().sort({ createdAt: -1 }).limit(limit).lean();
  return {
    courses: courses.map((c) => ({
      id: c._id.toString(),
      slug: c.slug,
      title: c.title,
      language: c.language ?? "",
      level: c.level ?? "",
      prices: c.prices ?? {},
      price: c.price ?? 0,
      currency: c.currency ?? "USD",
      published: c.published ?? false,
      upcoming: c.upcoming ?? false,
      moduleCount: c.modules?.length ?? 0,
      lessonCount: (c.modules ?? []).reduce((n, m) => n + (m.lessons?.length ?? 0), 0),
      createdAt: c.createdAt,
    })),
    total: courses.length,
    server: serverIdentity(),
  };
}

/** Admin view of one course by id or slug, or null when it does not exist. */
export async function getCourseDetail(identifier: string) {
  await connectDb();
  // Same resolution order as the write layer (id first, then slug), so a
  // course that was just created can never be found by one path and missed by
  // the other.
  const lookup = courseLookup(identifier);
  const doc = lookup.id ? await Course.findById(lookup.id) : null;
  const course = doc ?? (await Course.findOne({ slug: lookup.slug }));
  if (!course) return null;
  const enrollmentCount = await CourseEnrollment.countDocuments({ course: course._id });
  return { course: courseSummary(course.toObject()), enrollmentCount, server: serverIdentity() };
}

/** CRM lead search. Returns at most `perPage` rows (100 is the ceiling). */
export async function searchLeads(args: LeadSearchArgs, auth: McpAuth) {
  await connectDb();
  const filter: Record<string, unknown> = {};

  if (args.q?.trim()) {
    const q = args.q.trim();
    filter.$or = [
      { name: { $regex: q, $options: "i" } },
      { email: { $regex: q, $options: "i" } },
      { phone: { $regex: q, $options: "i" } },
    ];
  }
  if (args.status) filter.status = args.status;
  if (args.source) filter.source = args.source;
  if (args.priority) filter.priority = args.priority;

  if (args.owner === "unassigned") {
    filter.owner = null;
  } else if (args.owner === "mine") {
    filter.owner = new Types.ObjectId(auth.actorId);
  } else if (args.owner && Types.ObjectId.isValid(args.owner)) {
    filter.owner = new Types.ObjectId(args.owner);
  }

  const now = new Date();
  if (args.followup === "overdue") {
    filter.followUpAt = { $lt: now };
  } else if (args.followup === "today") {
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(end.getDate() + 1);
    filter.followUpAt = { $gte: start, $lt: end };
  } else if (args.followup === "upcoming") {
    filter.followUpAt = { $gte: now };
  }

  const [leads, total] = await Promise.all([
    Lead.find(filter)
      .sort({ createdAt: -1 })
      .skip((args.page - 1) * args.perPage)
      .limit(args.perPage)
      .lean(),
    Lead.countDocuments(filter),
  ]);

  return {
    leads: leads.map((lead) =>
      serializeLead(lead as unknown as Parameters<typeof serializeLead>[0]),
    ),
    total,
    page: args.page,
    perPage: args.perPage,
  };
}

/** Run one admin report. `days` only affects `growth` and is clamped by callers. */
export async function runReport(report: ReportName, days: number) {
  await connectDb();
  const data = await REPORT_REGISTRY[report]({ days });
  return { report, days, data };
}
