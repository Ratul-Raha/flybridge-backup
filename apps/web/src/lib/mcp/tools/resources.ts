import "server-only";

import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { connectDb } from "@/lib/db";
import { Resource } from "@/lib/models/resource";
import { RESOURCE_CATEGORIES } from "@/lib/resource-categories";
import { cleanPrices } from "@/lib/pricing";
import {
  RESOURCE_FILE_TYPES,
  ResourceWriteError,
  createResource,
  findResourceForWrite,
  publishResource,
  updateResource,
  type ResourceDocument,
} from "@/lib/resources/write";
import type { McpAuth } from "@/lib/mcp/auth";
import { McpToolError, defineTool } from "@/lib/mcp/tool";

/** Admin view of a loaded resource document: everything the editor can see, including drafts. */
function resourceSummaryOf(resource: ResourceDocument) {
  return {
    id: resource._id.toString(),
    title: resource.title,
    description: resource.description ?? "",
    category: resource.category,
    fileType: resource.fileType,
    fileUrl: resource.fileUrl,
    fileName: resource.fileName ?? null,
    fileSize: resource.fileSize ?? 0,
    thumbnail: resource.thumbnail ?? null,
    releaseDate: resource.releaseDate,
    access: resource.access,
    price: resource.price ?? 0,
    prices: cleanPrices(resource.prices),
    featured: resource.featured ?? false,
    published: resource.published !== false,
    publishedAt: resource.publishedAt ?? null,
    youtubeUrl: resource.youtubeUrl ?? null,
    viewCount: resource.viewCount ?? 0,
    createdAt: resource.createdAt,
    updatedAt: resource.updatedAt,
  };
}

/** Same shape for lean (`select`) query results. */
function resourceSummaryFromLean(resource: Record<string, unknown>) {
  return {
    id: String(resource._id),
    title: String(resource.title ?? ""),
    description: String(resource.description ?? ""),
    category: String(resource.category ?? ""),
    fileType: String(resource.fileType ?? "other"),
    fileUrl: String(resource.fileUrl ?? ""),
    fileName: resource.fileName ?? null,
    fileSize: Number(resource.fileSize ?? 0),
    thumbnail: resource.thumbnail ?? null,
    releaseDate: resource.releaseDate,
    access: resource.access ?? "public",
    price: Number(resource.price ?? 0),
    prices: cleanPrices(resource.prices as Parameters<typeof cleanPrices>[0]),
    featured: resource.featured === true,
    published: resource.published !== false,
    publishedAt: resource.publishedAt ?? null,
    youtubeUrl: resource.youtubeUrl ?? null,
    viewCount: Number(resource.viewCount ?? 0),
    createdAt: resource.createdAt,
    updatedAt: resource.updatedAt,
  };
}

const pricesSchema = z.object({
  USD: z.number().min(0).optional(),
  BDT: z.number().min(0).optional(),
});

const resourceFields = {
  title: z.string().min(1).optional(),
  description: z.string().optional(),
  category: z
    .enum(RESOURCE_CATEGORIES as unknown as [string, ...string[]])
    .optional()
    .describe(`One of: ${RESOURCE_CATEGORIES.join(", ")}`),
  fileType: z
    .enum(RESOURCE_FILE_TYPES as unknown as [string, ...string[]])
    .optional()
    .describe("Defaults to \"other\""),
  fileUrl: z
    .string()
    .min(1)
    .optional()
    .describe("S3 `ref` from create_upload_url (scope \"resources\"), or a public URL"),
  fileName: z.string().optional(),
  fileSize: z.number().min(0).optional().describe("File size in bytes"),
  publicId: z.string().optional().describe("Storage key for the file, when the upload returned one"),
  thumbnail: z.string().optional().describe("S3 ref or URL of the thumbnail"),
  thumbnailPublicId: z.string().optional(),
  releaseDate: z.string().optional().describe("ISO date; defaults to now"),
  access: z.enum(["public", "members"]).optional().describe("Public resources are always free"),
  price: z.number().min(0).optional().describe("Only used when access is \"members\""),
  prices: pricesSchema.optional().describe("Per-currency prices, e.g. { BDT: 500 }"),
  featured: z.boolean().optional(),
  youtubeUrl: z.string().optional(),
};

/** `create_resource` requires these three, so they are declared separately. */
const { title: _title, category: _category, fileUrl: _fileUrl, ...resourceOptionalFields } =
  resourceFields;

function rethrow(error: unknown): never {
  if (error instanceof ResourceWriteError) throw new McpToolError(error.status, error.message);
  throw error;
}

function actorOf(auth: McpAuth) {
  return { userId: auth.actorId, name: auth.actorName, email: auth.actorEmail };
}

export function registerResourceTools(server: McpServer, auth: McpAuth): void {
  defineTool(
    server,
    auth,
    "list_resources",
    {
      title: "List resources",
      description:
        "List the downloadable resources (guides, checklists, templates, videos) with their category, access, price and publication state. Includes unpublished drafts. Returns at most 100 rows per page.",
      scope: "read",
      readOnly: true,
      inputSchema: {
        q: z.string().optional().describe("Free-text match on title or description"),
        category: z.enum(RESOURCE_CATEGORIES as unknown as [string, ...string[]]).optional(),
        access: z.enum(["public", "members"]).optional(),
        published: z.boolean().optional().describe("Filter drafts (false) or live resources (true)"),
        page: z.number().int().min(1).default(1),
        perPage: z.number().int().min(1).max(100).default(25),
      },
    },
    async (args) => {
      await connectDb();
      const filter: Record<string, unknown> = {};
      if (args.q?.trim()) {
        const q = args.q.trim();
        filter.$or = [
          { title: { $regex: q, $options: "i" } },
          { description: { $regex: q, $options: "i" } },
        ];
      }
      if (args.category) filter.category = args.category;
      if (args.access) filter.access = args.access;
      if (args.published !== undefined) filter.published = args.published;

      const [resources, total] = await Promise.all([
        Resource.find(filter)
          .sort({ releaseDate: -1, createdAt: -1 })
          .skip((args.page - 1) * args.perPage)
          .limit(args.perPage)
          .lean(),
        Resource.countDocuments(filter),
      ]);

      return {
        resources: resources.map((r) => resourceSummaryFromLean(r as Record<string, unknown>)),
        total,
        page: args.page,
        perPage: args.perPage,
      };
    },
  );

  defineTool(
    server,
    auth,
    "get_resource",
    {
      title: "Get resource",
      description:
        "Full admin record for one resource by id, including unpublished drafts, the stored file URL, thumbnail and counters. Use this before editing or publishing.",
      scope: "read",
      readOnly: true,
      inputSchema: { resourceId: z.string().describe("Resource id") },
    },
    async ({ resourceId }) => {
      const resource = await findResourceForWrite(resourceId);
      if (!resource) throw new McpToolError(404, `Resource not found: ${resourceId}`);
      return { resource: resourceSummaryOf(resource) };
    },
  );

  defineTool(
    server,
    auth,
    "create_resource",
    {
      title: "Create resource (unpublished)",
      description:
        "Create a downloadable resource: title, category, file and access. The resource is ALWAYS created unpublished — publishing is a separate `publish_resource` call, so a wrong file or category never reaches students in the same step. Upload the file first with create_upload_url (scope \"resources\") and pass the returned `ref` as fileUrl, or pass a public URL.",
      scope: "write",
      readOnly: false,
      inputSchema: {
        title: z.string().min(1),
        category: z
          .enum(RESOURCE_CATEGORIES as unknown as [string, ...string[]])
          .describe(`One of: ${RESOURCE_CATEGORIES.join(", ")}`),
        fileUrl: z
          .string()
          .min(1)
          .describe("S3 `ref` from create_upload_url (scope \"resources\"), or a public URL"),
        ...resourceOptionalFields,
      },
    },
    async (args) => {
      try {
        const resource = await createResource(args as Record<string, unknown>, actorOf(auth), {
          published: false,
        });
        return {
          resource: {
            id: resource._id.toString(),
            title: resource.title,
            category: resource.category,
            fileType: resource.fileType,
            access: resource.access,
            price: resource.price ?? 0,
            published: resource.published !== false,
          },
          next: "Review it with get_resource, then call publish_resource to make it live.",
        };
      } catch (error) {
        rethrow(error);
      }
    },
  );

  defineTool(
    server,
    auth,
    "update_resource",
    {
      title: "Update resource",
      description:
        "Update a resource by id. Only the fields you pass change; replacing the file or thumbnail deletes the old one from storage. Publishing is not possible here — use publish_resource.",
      scope: "write",
      readOnly: false,
      idempotent: true,
      inputSchema: { resourceId: z.string().describe("Resource id"), ...resourceFields },
    },
    async (args) => {
      const { resourceId, ...body } = args;
      const resource = await findResourceForWrite(resourceId);
      if (!resource) throw new McpToolError(404, `Resource not found: ${resourceId}`);
      try {
        const { changedFields } = await updateResource(
          resource,
          body as Record<string, unknown>,
          actorOf(auth),
        );
        return {
          resource: {
            id: resource._id.toString(),
            title: resource.title,
            category: resource.category,
            access: resource.access,
            price: resource.price ?? 0,
          },
          changedFields,
          published: resource.published !== false,
        };
      } catch (error) {
        rethrow(error);
      }
    },
  );

  defineTool(
    server,
    auth,
    "publish_resource",
    {
      title: "Publish resource",
      description:
        "Make a resource live. Separate from create_resource on purpose: check the file, the category and the access first, then publish. Emits resource.created, which notifies every user that a new resource is available. Pass confirm: true.",
      scope: "write",
      readOnly: false,
      inputSchema: {
        resourceId: z.string().describe("Resource id"),
        confirm: z.literal(true).describe("Must be true — confirms the resource is ready to go live"),
      },
    },
    async ({ resourceId }) => {
      const resource = await findResourceForWrite(resourceId);
      if (!resource) throw new McpToolError(404, `Resource not found: ${resourceId}`);
      const { alreadyPublished } = await publishResource(resource, actorOf(auth));
      return {
        resource: {
          id: resource._id.toString(),
          title: resource.title,
          category: resource.category,
          access: resource.access,
        },
        published: true,
        alreadyPublished,
      };
    },
  );
}
