import "server-only";

import type { HydratedDocument } from "mongoose";
import { Types } from "mongoose";
import { revalidatePath, revalidateTag } from "next/cache";
import { connectDb } from "@/lib/db";
import { Resource, type ResourceDoc } from "@/lib/models/resource";
import { RESOURCE_CATEGORIES, isResourceCategory } from "@/lib/resource-categories";
import { RESOURCE_COUNTS_TAG } from "@/lib/resource-counts";
import { sanitizePrices } from "@/lib/pricing";
import { deleteMediaRefs, isStoredMediaRef } from "@/lib/storage";
import { emitEvent } from "@/lib/events/emit";

/**
 * Shared resource write layer, mirroring `lib/courses/write.ts`. The MCP server
 * goes through these functions so a resource created by Claude is the same
 * thing a resource created in the admin editor would be.
 *
 * Publication is never taken from the request body: callers decide explicitly.
 * MCP always creates unpublished and publishes through `publishResource`, so a
 * draft never reaches students (or their notifications) in the same step.
 */

/** A write that the caller should surface as an HTTP/tool error, not a crash. */
export class ResourceWriteError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = "ResourceWriteError";
    this.status = status;
  }
}

/** A loaded, savable resource document. */
export type ResourceDocument = HydratedDocument<ResourceDoc>;

export type ResourceActor = {
  userId?: string;
  name?: string;
  email?: string;
};

export const RESOURCE_FILE_TYPES = [
  "pdf",
  "image",
  "video",
  "audio",
  "other",
  "link",
] as const;

export type ResourceFileType = (typeof RESOURCE_FILE_TYPES)[number];

export const RESOURCE_FIELD_LABELS: Record<string, string> = {
  title: "Title",
  description: "Description",
  category: "Category",
  fileType: "File type",
  fileUrl: "File",
  fileName: "File name",
  fileSize: "File size",
  publicId: "File key",
  thumbnail: "Thumbnail",
  thumbnailPublicId: "Thumbnail key",
  releaseDate: "Release date",
  access: "Access",
  price: "Price",
  prices: "Prices",
  featured: "Featured",
  published: "Published",
  youtubeUrl: "YouTube URL",
};

function str(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function actorPayload(actor: ResourceActor | undefined) {
  return actor ? { name: actor.name, email: actor.email, userId: actor.userId } : undefined;
}

/** Drop the cached listing and the derived counters so the change shows up. */
export function revalidateResourceListings(id?: string): void {
  revalidateTag(RESOURCE_COUNTS_TAG);
  revalidatePath("/resources");
  if (id) revalidatePath(`/resources/${id}`);
}

function assertFileType(value: unknown): ResourceFileType {
  if (value === undefined || value === null || value === "") return "other";
  const fileType = str(value);
  if (!(RESOURCE_FILE_TYPES as readonly string[]).includes(fileType)) {
    throw new ResourceWriteError(
      400,
      `Invalid file type "${fileType}". Use one of: ${RESOURCE_FILE_TYPES.join(", ")}.`,
    );
  }
  return fileType as ResourceFileType;
}

function assertCategory(value: unknown): string {
  const category = str(value);
  if (!isResourceCategory(category)) {
    throw new ResourceWriteError(
      400,
      `A valid category is required. Use one of: ${RESOURCE_CATEGORIES.join(", ")}.`,
    );
  }
  return category;
}

/** `resource.created` is the "resource published" event: it notifies every user. */
async function emitResourcePublished(
  resource: ResourceDocument,
  actor: ResourceActor | undefined,
): Promise<void> {
  await emitEvent("resource.created", {
    resource: {
      id: resource._id.toString(),
      title: resource.title,
      description: resource.description ?? null,
      category: resource.category,
      fileType: resource.fileType,
      thumbnail: resource.thumbnail ?? null,
      access: resource.access,
      price: resource.price ?? 0,
    },
    actor: actorPayload(actor),
  });
}

/**
 * Create a resource. `published` is never taken from the body — callers decide
 * explicitly (the HTTP route keeps the editor's flag, MCP always creates
 * unpublished and publishes through `publishResource`).
 */
export async function createResource(
  body: Record<string, unknown>,
  actor: ResourceActor | undefined,
  options: { published?: boolean } = {},
): Promise<ResourceDocument> {
  await connectDb();

  const title = str(body.title);
  if (!title) throw new ResourceWriteError(400, "Title is required");

  const fileUrl = str(body.fileUrl);
  if (!fileUrl) {
    throw new ResourceWriteError(
      400,
      "A file is required: pass the `ref` from create_upload_url, or a public URL",
    );
  }

  const category = assertCategory(body.category);
  const fileType = assertFileType(body.fileType);
  const access = body.access === "members" ? "members" : "public";

  const releaseDate = body.releaseDate ? new Date(String(body.releaseDate)) : new Date();
  if (Number.isNaN(releaseDate.getTime())) {
    throw new ResourceWriteError(400, "Invalid release date");
  }

  const published = options.published === true;

  const resource = await Resource.create({
    title,
    description: str(body.description),
    category,
    fileType,
    fileUrl,
    fileName: str(body.fileName) || undefined,
    fileSize: Math.max(0, Number(body.fileSize) || 0),
    publicId: str(body.publicId) || undefined,
    thumbnail: str(body.thumbnail) || undefined,
    thumbnailPublicId: str(body.thumbnailPublicId) || undefined,
    releaseDate,
    access,
    price: access === "members" ? Math.max(0, Number(body.price) || 0) : 0,
    prices: access === "members" ? sanitizePrices(body.prices) : undefined,
    featured: body.featured === true,
    published,
    publishedAt: published ? new Date() : undefined,
    youtubeUrl: str(body.youtubeUrl) || undefined,
    createdBy: actor?.userId,
  });

  revalidateResourceListings(resource._id.toString());

  if (published) await emitResourcePublished(resource, actor);

  return resource;
}

/** Load a resource for writing, or null when the id is invalid or unknown. */
export async function findResourceForWrite(id: string): Promise<ResourceDocument | null> {
  const trimmed = str(id);
  if (!Types.ObjectId.isValid(trimmed)) return null;
  await connectDb();
  return Resource.findById(trimmed);
}

/**
 * Update a resource. Only the fields present in `body` change. Publication is
 * rejected here on purpose — use `publishResource`.
 */
export async function updateResource(
  resource: ResourceDocument,
  body: Record<string, unknown>,
  _actor: ResourceActor | undefined,
): Promise<{ changedFields: string[] }> {
  if ("published" in body) {
    throw new ResourceWriteError(400, "Use publish_resource to change publication state");
  }

  // Snapshot the stored media so anything replaced by this edit can be deleted
  // from storage after the document is saved.
  const previous = {
    fileUrl: resource.fileUrl,
    publicId: resource.publicId,
    thumbnail: resource.thumbnail,
    thumbnailPublicId: resource.thumbnailPublicId,
  };
  let fileChanged = false;
  const changed: string[] = [];

  if ("title" in body) {
    const title = str(body.title);
    if (!title) throw new ResourceWriteError(400, "Title cannot be empty");
    if (title !== resource.title) {
      resource.title = title;
      changed.push(RESOURCE_FIELD_LABELS.title);
    }
  }

  if ("description" in body) {
    const description = str(body.description);
    if (description !== (resource.description ?? "")) {
      resource.description = description;
      changed.push(RESOURCE_FIELD_LABELS.description);
    }
  }

  if ("category" in body) {
    const category = assertCategory(body.category);
    if (category !== resource.category) {
      resource.category = category;
      changed.push(RESOURCE_FIELD_LABELS.category);
    }
  }

  if ("fileType" in body) {
    const fileType = assertFileType(body.fileType);
    if (fileType !== resource.fileType) {
      resource.fileType = fileType;
      changed.push(RESOURCE_FIELD_LABELS.fileType);
    }
  }

  if ("fileUrl" in body) {
    const next = str(body.fileUrl);
    if (!next) throw new ResourceWriteError(400, "File URL cannot be empty");
    if (next !== resource.fileUrl) {
      fileChanged = true;
      resource.fileUrl = next;
      changed.push(RESOURCE_FIELD_LABELS.fileUrl);
    }
  }

  if ("fileName" in body) {
    resource.fileName = str(body.fileName) || undefined;
    changed.push(RESOURCE_FIELD_LABELS.fileName);
  }

  if ("fileSize" in body) {
    const size = Math.max(0, Number(body.fileSize) || 0);
    if (size !== (resource.fileSize ?? 0)) {
      resource.fileSize = size;
      changed.push(RESOURCE_FIELD_LABELS.fileSize);
    }
  }

  if ("publicId" in body) {
    const next = str(body.publicId);
    if (next) resource.publicId = next;
    // An empty key on an unchanged file means the editor never received the key
    // (legacy rows), so keep the stored one for future deletes.
    else if (fileChanged) resource.publicId = undefined;
    changed.push(RESOURCE_FIELD_LABELS.publicId);
  }

  if ("thumbnail" in body) {
    const next = str(body.thumbnail) || undefined;
    if (next !== (resource.thumbnail ?? undefined)) {
      resource.thumbnail = next;
      changed.push(RESOURCE_FIELD_LABELS.thumbnail);
    }
  }

  if ("thumbnailPublicId" in body) {
    const next = str(body.thumbnailPublicId);
    if (next) resource.thumbnailPublicId = next;
    else if (!resource.thumbnail || resource.thumbnail !== previous.thumbnail) {
      resource.thumbnailPublicId = undefined;
    }
    changed.push(RESOURCE_FIELD_LABELS.thumbnailPublicId);
  }

  if ("releaseDate" in body) {
    const releaseDate = new Date(String(body.releaseDate));
    if (Number.isNaN(releaseDate.getTime())) {
      throw new ResourceWriteError(400, "Invalid release date");
    }
    resource.releaseDate = releaseDate;
    changed.push(RESOURCE_FIELD_LABELS.releaseDate);
  }

  if ("access" in body) {
    const access = body.access === "members" ? "members" : "public";
    if (access !== resource.access) {
      resource.access = access;
      changed.push(RESOURCE_FIELD_LABELS.access);
    }
    if (access === "members") {
      if (typeof body.price === "number") {
        resource.price = Math.max(0, body.price);
        changed.push(RESOURCE_FIELD_LABELS.price);
      }
      const prices = sanitizePrices(body.prices);
      if (prices) {
        resource.prices = prices;
        changed.push(RESOURCE_FIELD_LABELS.prices);
      }
    } else {
      // Public resources are free; drop any leftover pricing.
      resource.price = 0;
      resource.prices = undefined;
    }
  } else {
    if (typeof body.price === "number" && resource.access === "members") {
      resource.price = Math.max(0, body.price);
      changed.push(RESOURCE_FIELD_LABELS.price);
    }
    if ("prices" in body && resource.access === "members") {
      const prices = sanitizePrices(body.prices);
      if (prices) {
        resource.prices = prices;
        changed.push(RESOURCE_FIELD_LABELS.prices);
      }
    }
  }

  if (typeof body.featured === "boolean" && body.featured !== (resource.featured ?? false)) {
    resource.featured = body.featured;
    changed.push(RESOURCE_FIELD_LABELS.featured);
  }

  if ("youtubeUrl" in body) {
    resource.youtubeUrl = str(body.youtubeUrl) || undefined;
    changed.push(RESOURCE_FIELD_LABELS.youtubeUrl);
  }

  await resource.save();

  // Delete replaced/removed files and thumbnails from storage. Only refs that
  // actually point at our storage are considered — YouTube/external links must
  // never be sent to the media-delete helper.
  const removedRefs: string[] = [];
  if (previous.publicId && previous.publicId !== resource.publicId) {
    removedRefs.push(previous.publicId);
  }
  if (previous.thumbnailPublicId && previous.thumbnailPublicId !== resource.thumbnailPublicId) {
    removedRefs.push(previous.thumbnailPublicId);
  }
  if (!previous.publicId && previous.fileUrl !== resource.fileUrl && isStoredMediaRef(previous.fileUrl)) {
    removedRefs.push(previous.fileUrl);
  }
  if (
    !previous.thumbnailPublicId &&
    previous.thumbnail &&
    previous.thumbnail !== resource.thumbnail &&
    isStoredMediaRef(previous.thumbnail)
  ) {
    removedRefs.push(previous.thumbnail);
  }
  if (removedRefs.length > 0) await deleteMediaRefs(removedRefs);

  revalidateResourceListings(resource._id.toString());

  return { changedFields: changed };
}

/**
 * Make a resource live. Separate from `createResource` on purpose: check the
 * file, the category and the access first, then publish. Emits
 * `resource.created`, which notifies every user that a new resource is out.
 */
export async function publishResource(
  resource: ResourceDocument,
  actor: ResourceActor | undefined,
): Promise<{ alreadyPublished: boolean }> {
  if (resource.published !== false) return { alreadyPublished: true };

  resource.published = true;
  resource.publishedAt = new Date();
  await resource.save();

  revalidateResourceListings(resource._id.toString());
  await emitResourcePublished(resource, actor);

  return { alreadyPublished: false };
}
