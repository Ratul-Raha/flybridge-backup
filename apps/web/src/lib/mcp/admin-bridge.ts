import "server-only";

import { NextRequest } from "next/server";
import { withSessionOverride } from "@/lib/auth/session-override";
import type { SessionUser } from "@/lib/auth/session";
import { ROUTE_MODULES } from "@/lib/mcp/admin-routes";
import type { McpAuth } from "@/lib/mcp/auth";
import { McpToolError } from "@/lib/mcp/tool";

/**
 * Invoke an existing admin API route handler on behalf of the MCP actor.
 *
 * The routes stay the single source of truth: the bridge builds the same
 * `NextRequest` the browser would send, runs the handler inside a session
 * override that resolves to the key's admin user, and turns the response back
 * into tool output. Nothing is re-implemented, so validation, caps, audit rows
 * and side effects are identical to the admin UI.
 */

export type AdminCall = {
  path: string;
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  params?: Record<string, string>;
  query?: Record<string, string | number | boolean>;
  body?: Record<string, unknown>;
};

type RouteHandler = (
  request: NextRequest,
  context: { params: Record<string, string> },
) => Promise<Response> | Response;

const MAX_TEXT = 20_000;

/** The admin session the routes will see for this call. */
export function sessionFor(auth: McpAuth): SessionUser {
  return {
    uid: auth.actorId,
    userId: auth.actorId,
    name: auth.actorName,
    email: auth.actorEmail,
    role: "admin",
    // Admin routes gate on role; "paid" avoids any free-tier branch.
    subscription: "paid",
  };
}

function errorMessage(status: number, payload: unknown, text: string): string {
  if (payload && typeof payload === "object") {
    const record = payload as Record<string, unknown>;
    for (const key of ["error", "message"]) {
      const value = record[key];
      if (typeof value === "string" && value) return value;
    }
  }
  if (text && text.length <= 300) return text;
  return `Request failed with status ${status}`;
}

export async function callAdminRoute(call: AdminCall, auth: McpAuth): Promise<unknown> {
  const load = ROUTE_MODULES[call.path];
  if (!load) throw new McpToolError(404, `Unknown admin route: ${call.path}`);

  const module = await load();
  const handler = module[call.method] as RouteHandler | undefined;
  if (typeof handler !== "function") {
    throw new McpToolError(405, `${call.method} is not supported on /api/${call.path}`);
  }

  const params = call.params ?? {};
  const resolved = call.path.replace(/\[(\w+)\]/g, (_match, key: string) => {
    const value = params[key];
    if (!value) throw new McpToolError(400, `Missing path parameter "${key}"`);
    return encodeURIComponent(value);
  });

  const url = new URL(`http://mcp.internal/api/${resolved}`);
  for (const [key, value] of Object.entries(call.query ?? {})) {
    if (value === undefined || value === null || value === "") continue;
    url.searchParams.set(key, String(value));
  }

  const init: ConstructorParameters<typeof NextRequest>[1] = { method: call.method };
  if (call.body !== undefined && call.method !== "GET") {
    init.body = JSON.stringify(call.body);
    init.headers = { "content-type": "application/json" };
  }

  const request = new NextRequest(url, init);

  const response = await withSessionOverride(sessionFor(auth), () =>
    Promise.resolve(handler(request, { params })),
  );

  const text = await response.text();
  let payload: unknown = null;
  try {
    payload = text ? JSON.parse(text) : null;
  } catch {
    payload = null;
  }

  if (!response.ok) {
    throw new McpToolError(response.status, errorMessage(response.status, payload, text));
  }

  if (payload !== null) return payload;
  return text ? { text: text.slice(0, MAX_TEXT) } : { ok: true };
}
