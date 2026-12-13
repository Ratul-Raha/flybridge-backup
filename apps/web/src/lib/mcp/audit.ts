import "server-only";

import { connectDb } from "@/lib/db";
import { BotAuditLog } from "@/lib/models/bot-audit-log";
import type { McpAuth } from "@/lib/mcp/auth";

/** Keep audit rows bounded: a tool result can be a whole report. */
const MAX_STORED_CHARS = 20_000;

function clamp(value: unknown): unknown {
  if (value === undefined || value === null) return null;
  try {
    const json = JSON.stringify(value);
    if (json.length <= MAX_STORED_CHARS) return value;
    return {
      truncated: true,
      preview: json.slice(0, MAX_STORED_CHARS),
    };
  } catch {
    return { unserializable: true };
  }
}

export type McpAuditEntry = {
  auth: McpAuth;
  tool: string;
  args: unknown;
  status: "success" | "error";
  result?: unknown;
  error?: string;
  durationMs: number;
};

/**
 * Every MCP tool call lands in the same BotAuditLog the in-app ops bot uses, so
 * admin review is one place. `message` carries the key fingerprint because a
 * machine call has no chat message behind it.
 */
export async function recordMcpCall(entry: McpAuditEntry): Promise<void> {
  try {
    await connectDb();
    await BotAuditLog.create({
      adminUser: entry.auth.actorId,
      message: `mcp:${entry.auth.keyId}`,
      toolId: entry.tool,
      parameters: clamp(entry.args),
      confirmed: true,
      status: entry.status,
      result: clamp(entry.result),
      error: entry.error ?? "",
      durationMs: entry.durationMs,
    });
  } catch (error) {
    // Auditing must never mask the tool's own outcome, but a lost audit row is
    // worth shouting about in the server logs.
    console.error("[mcp] audit write failed", error);
  }
}
