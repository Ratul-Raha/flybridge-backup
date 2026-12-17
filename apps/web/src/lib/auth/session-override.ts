import "server-only";

import { AsyncLocalStorage } from "node:async_hooks";
import type { SessionUser } from "@/lib/auth/session";

/**
 * Scoped admin-session override.
 *
 * The admin API routes authenticate with `readSession()` / `requireAdmin()`,
 * which read the browser session cookie. An MCP client has no cookie — it
 * presents a bearer key — so the MCP tools need a way to run an existing route
 * handler as the admin actor that owns the key.
 *
 * This storage carries that session for the duration of one tool call. It is
 * only ever populated by `lib/mcp/admin-bridge.ts`, and only after
 * `requireMcpAuth()` has resolved the key to an admin user, so it can never be
 * reached from a request body, a query string or a public route. Outside an
 * `withSessionOverride()` scope `readSession()` behaves exactly as before.
 */

const storage = new AsyncLocalStorage<SessionUser>();

export function getSessionOverride(): SessionUser | null {
  return storage.getStore() ?? null;
}

export function withSessionOverride<T>(session: SessionUser, fn: () => Promise<T>): Promise<T> {
  return storage.run(session, fn);
}
