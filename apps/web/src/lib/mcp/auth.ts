import "server-only";

import crypto from "crypto";
import { connectDb } from "@/lib/db";
import { User } from "@/lib/models/user";

/**
 * Machine auth for the MCP endpoint.
 *
 * Browser sessions are useless here: an MCP client is not a browser and must
 * not be able to ride an admin cookie. Dedicated bearer keys instead, one
 * read/write pair per admin actor:
 *
 *   MCP_API_KEY + MCP_ADMIN_WRITE_KEY         → actor MCP_ACTOR_EMAIL
 *   MCP_API_KEY_DEV + MCP_ADMIN_WRITE_KEY_DEV → actor MCP_ACTOR_EMAIL_DEV
 *
 * Within a pair, the read key gets read scope (reports, users, orders, leads, …)
 * and the write key gets write scope (everything read can do plus writes), so
 * every actor has both scopes available; the key decides which one is used.
 *
 * Keys are compared with `crypto.timingSafeEqual`. Every call is attributed to
 * the actor that owns the presented key, which is what the audit log, the
 * `createdBy` field and the event actor use.
 */

export type McpScope = "read" | "write";

export type McpAuth = {
  scope: McpScope;
  /** Short, non-reversible fingerprint of the key, for the audit log. */
  keyId: string;
  actorId: string;
  actorName: string;
  actorEmail: string;
};

export class McpAuthError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = "McpAuthError";
    this.status = status;
  }
}

/** One admin actor and the keys that authenticate as them. */
type ActorKeys = {
  /** Env var that holds this actor's email, for error messages. */
  label: string;
  email: string;
  readKey: string;
  writeKey: string;
};

function timingSafeEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function fingerprint(key: string): string {
  return crypto.createHash("sha256").update(key).digest("hex").slice(0, 12);
}

function bearerFrom(request: Request): string {
  const header = request.headers.get("authorization") ?? "";
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  return match ? match[1].trim() : "";
}

function actorKeysFromEnv(): ActorKeys[] {
  const env = process.env;
  const actors: ActorKeys[] = [
    {
      label: "MCP_ACTOR_EMAIL",
      email: env.MCP_ACTOR_EMAIL?.trim().toLowerCase() ?? "",
      readKey: env.MCP_API_KEY?.trim() ?? "",
      writeKey: env.MCP_ADMIN_WRITE_KEY?.trim() ?? "",
    },
    {
      label: "MCP_ACTOR_EMAIL_DEV",
      email: env.MCP_ACTOR_EMAIL_DEV?.trim().toLowerCase() ?? "",
      readKey: env.MCP_API_KEY_DEV?.trim() ?? "",
      writeKey: env.MCP_ADMIN_WRITE_KEY_DEV?.trim() ?? "",
    },
  ];
  // An actor only counts as configured when it has an email and at least one key.
  return actors.filter((actor) => actor.email && (actor.readKey || actor.writeKey));
}

export async function requireMcpAuth(request: Request): Promise<McpAuth> {
  const actors = actorKeysFromEnv();

  if (actors.length === 0) {
    throw new McpAuthError(503, "MCP is not configured on this server");
  }

  const presented = bearerFrom(request);
  if (!presented) throw new McpAuthError(401, "Missing bearer key");

  // Write keys are checked first: a write key is a superset of the read key.
  let matched: { actor: ActorKeys; scope: McpScope } | null = null;
  for (const actor of actors) {
    if (actor.writeKey && timingSafeEquals(presented, actor.writeKey)) {
      matched = { actor, scope: "write" };
      break;
    }
    if (actor.readKey && timingSafeEquals(presented, actor.readKey)) {
      matched = { actor, scope: "read" };
      break;
    }
  }
  if (!matched) throw new McpAuthError(401, "Invalid bearer key");

  const { actor: owner, scope } = matched;

  await connectDb();
  const actor = await User.findOne({ email: owner.email })
    .select("_id name email accountType")
    .lean();
  if (!actor || actor.accountType !== "admin") {
    throw new McpAuthError(
      503,
      `${owner.label} does not resolve to an admin account on this server`,
    );
  }

  return {
    scope,
    keyId: fingerprint(presented),
    actorId: actor._id.toString(),
    actorName: actor.name ?? "MCP",
    actorEmail: actor.email ?? owner.email,
  };
}
