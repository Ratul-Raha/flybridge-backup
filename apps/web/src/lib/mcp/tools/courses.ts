import "server-only";

import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import {
  CourseWriteError,
  attachAsset,
  createCourse,
  findCourseForWrite,
  publishCourse,
  updateCourse,
} from "@/lib/courses/write";
import { COURSE_CATEGORIES } from "@/lib/course-categories";
import { serverIdentity } from "@/lib/mcp/identity";
import type { McpAuth } from "@/lib/mcp/auth";
import { McpToolError, defineTool } from "@/lib/mcp/tool";

const SKILLS = ["reading", "listening", "speaking", "writing", "general"] as const;

const lessonSchema = z.object({
  title: z.string().describe("Lesson title"),
  duration: z.string().optional().describe('e.g. "12 min"'),
  videoUrl: z.string().optional().describe("S3 ref or URL of the lesson video"),
  thumbnailUrl: z.string().optional(),
  pdfUrl: z.string().optional().describe("S3 ref or URL of the lesson PDF"),
  content: z.string().optional().describe("Lesson text (markdown/plain)"),
  skill: z.enum(SKILLS).optional(),
  quiz: z.boolean().optional().describe("Defaults to true"),
  freePreview: z.boolean().optional().describe("Playable without an enrolment"),
  topics: z
    .object({
      description: z.string().optional(),
      items: z
        .array(z.object({ skill: z.enum(SKILLS).optional(), text: z.string() }))
        .optional(),
    })
    .optional(),
});

const moduleSchema = z.object({
  title: z.string(),
  lessons: z.array(lessonSchema).default([]),
});

const bookSchema = z.object({
  title: z.string(),
  description: z.string().optional(),
  pdfUrl: z.string().describe("Required — books without a PDF are dropped"),
});

const pricesSchema = z.object({
  USD: z.number().min(0).optional(),
  BDT: z.number().min(0).optional(),
});

const discountSchema = z.object({
  active: z.boolean(),
  name: z.string().optional(),
  price: z.number().min(0).optional().describe("The price paid while the discount runs (BDT)"),
  startsAt: z.string().nullable().optional(),
  endsAt: z.string().nullable().optional(),
});

const courseFields = {
  slug: z.string().optional().describe("Defaults to a slug of the title"),
  badge: z.string().optional(),
  category: z.enum(COURSE_CATEGORIES as unknown as [string, ...string[]]).optional(),
  subtitle: z.string().optional(),
  description: z.string().optional(),
  level: z.string().optional().describe('e.g. "A1", "Beginner"'),
  language: z.string().optional().describe('e.g. "French"'),
  pace: z.string().optional(),
  price: z.number().min(0).optional(),
  currency: z.string().optional().describe('Defaults to "USD"'),
  prices: pricesSchema.optional().describe("Per-currency prices, e.g. { BDT: 4000 }"),
  discount: discountSchema.optional(),
  waitlistEnabled: z.boolean().optional(),
  wishlistDiscountPercent: z.number().min(0).max(100).optional(),
  image: z.string().optional().describe("S3 ref or URL of the cover image"),
  guidelinePdfUrl: z.string().optional(),
  featured: z.boolean().optional(),
  upcoming: z.boolean().optional(),
  certificateEnabled: z.boolean().optional(),
  modules: z.array(moduleSchema).optional(),
  books: z.array(bookSchema).optional(),
};

function rethrow(error: unknown): never {
  if (error instanceof CourseWriteError) throw new McpToolError(error.status, error.message);
  throw error;
}

function actorOf(auth: McpAuth) {
  return { userId: auth.actorId, name: auth.actorName, email: auth.actorEmail };
}

export function registerCourseTools(server: McpServer, auth: McpAuth): void {
  defineTool(
    server,
    auth,
    "create_course",
    {
      title: "Create course (unpublished)",
      description:
        "Create a course with its modules, lessons, pricing and media refs. The course is ALWAYS created unpublished — publishing is a separate `publish_course` call, so a wrong price or a misplaced video never goes live in the same step. Lesson text, topics and structure can be authored here; videos must already exist as files/URLs.",
      scope: "write",
      readOnly: false,
      inputSchema: { title: z.string().min(1), ...courseFields },
    },
    async (args) => {
      try {
        const course = await createCourse(args as Record<string, unknown>, actorOf(auth), {
          published: false,
        });
        return {
          course: {
            id: course._id.toString(),
            slug: course.slug,
            title: course.title,
            published: course.published,
            prices: course.prices ?? {},
            moduleCount: course.modules?.length ?? 0,
            lessonCount: (course.modules ?? []).reduce(
              (n, m) => n + (m.lessons?.length ?? 0),
              0,
            ),
          },
          // Which database/environment this write landed in. If a later read
          // says "Course not found", compare this with the `server` block that
          // list_all_courses / get_course_detail return — a mismatch means the
          // write and the read hit different databases, not a lost course.
          server: serverIdentity(),
          next: "Review it with get_course_detail, attach media with attach_asset, then call publish_course.",
        };
      } catch (error) {
        rethrow(error);
      }
    },
  );

  defineTool(
    server,
    auth,
    "update_course",
    {
      title: "Update course",
      description:
        "Update a course by id or slug. Only the fields you pass change. `modules`/`books` replace the whole array, so read the course with get_course_detail first. Publishing is not possible here — use publish_course.",
      scope: "write",
      readOnly: false,
      idempotent: true,
      inputSchema: { course: z.string().describe("Course id or slug"), ...courseFields },
    },
    async (args) => {
      const { course: identifier, ...body } = args;
      const course = await findCourseForWrite(identifier);
      if (!course) throw new McpToolError(404, `Course not found: ${identifier}`);
      try {
        const { changedFields } = await updateCourse(
          course,
          body as Record<string, unknown>,
          actorOf(auth),
        );
        return {
          course: { id: course._id.toString(), slug: course.slug, title: course.title },
          changedFields,
          published: course.published,
        };
      } catch (error) {
        rethrow(error);
      }
    },
  );

  defineTool(
    server,
    auth,
    "publish_course",
    {
      title: "Publish course",
      description:
        "Make a course live. Separate from create_course on purpose: check the price, the lessons and the media first, then publish. Emits course.updated and course.launched (which notifies students and runs launch automations). Pass confirm: true.",
      scope: "write",
      readOnly: false,
      inputSchema: {
        course: z.string().describe("Course id or slug"),
        confirm: z.literal(true).describe("Must be true — confirms the course is ready to go live"),
      },
    },
    async ({ course: identifier }) => {
      const course = await findCourseForWrite(identifier);
      if (!course) throw new McpToolError(404, `Course not found: ${identifier}`);
      const { alreadyPublished } = await publishCourse(course, actorOf(auth));
      return {
        course: { id: course._id.toString(), slug: course.slug, title: course.title },
        published: true,
        alreadyPublished,
      };
    },
  );

  defineTool(
    server,
    auth,
    "attach_asset",
    {
      title: "Attach asset to course",
      description:
        "Point one media slot at an uploaded file: the course cover image, the guideline PDF, or a lesson's videoUrl / pdfUrl / thumbnailUrl. Pass the `ref` returned by create_upload_url (or a public URL). Replacing an asset deletes the old file from storage.",
      scope: "write",
      readOnly: false,
      idempotent: true,
      inputSchema: {
        course: z.string().describe("Course id or slug"),
        target: z
          .enum(["image", "guidelinePdf", "lesson"])
          .describe("Which slot to set"),
        ref: z.string().min(1).describe("S3 ref from create_upload_url, or a URL"),
        moduleIndex: z.number().int().min(0).optional().describe("Required for target=lesson"),
        lessonIndex: z.number().int().min(0).optional().describe("Required for target=lesson"),
        field: z
          .enum(["videoUrl", "pdfUrl", "thumbnailUrl"])
          .optional()
          .describe("Required for target=lesson"),
      },
    },
    async (args) => {
      const course = await findCourseForWrite(args.course);
      if (!course) throw new McpToolError(404, `Course not found: ${args.course}`);

      const target =
        args.target === "lesson"
          ? {
              kind: "lesson" as const,
              moduleIndex: args.moduleIndex ?? -1,
              lessonIndex: args.lessonIndex ?? -1,
              field: args.field ?? "videoUrl",
            }
          : args.target === "image"
            ? { kind: "image" as const }
            : { kind: "guidelinePdf" as const };

      if (target.kind === "lesson" && (args.moduleIndex === undefined || args.lessonIndex === undefined)) {
        throw new McpToolError(400, "moduleIndex and lessonIndex are required for a lesson target");
      }

      try {
        const { path } = await attachAsset(course, target, args.ref, actorOf(auth));
        return { course: course.slug, attached: path, ref: args.ref };
      } catch (error) {
        rethrow(error);
      }
    },
  );
}
