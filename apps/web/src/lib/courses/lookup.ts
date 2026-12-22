/**
 * How a course identifier is resolved.
 *
 * Pure so it can be unit-tested: the MCP read helpers and the write layer must
 * resolve an id or a slug the same way, otherwise a course that was just
 * created can be "not found" through one path and found through the other.
 */

export type CourseLookup = {
  /** Set when the identifier is a 24-hex Mongo ObjectId. */
  id: string | null;
  /** Always set: slugs are stored lowercase. */
  slug: string;
};

const OBJECT_ID = /^[0-9a-f]{24}$/i;

export function courseLookup(identifier: string | null | undefined): CourseLookup {
  const trimmed = String(identifier ?? "").trim();
  return {
    id: OBJECT_ID.test(trimmed) ? trimmed : null,
    slug: trimmed.toLowerCase(),
  };
}
