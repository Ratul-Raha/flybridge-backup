import "server-only";

import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z, type ZodRawShape } from "zod";
import { OPS_TOOLS, type ToolDefinition, type ToolParameterProperty } from "@/lib/ai/ops-tools";
import { executeTool } from "@/lib/ops/tool-runner";
import type { McpAuth } from "@/lib/mcp/auth";
import { McpToolError, defineTool } from "@/lib/mcp/tool";

/**
 * Bridge the existing in-app ops-tool catalog into MCP. The tools are not
 * re-implemented: `executeTool` (the same function the ops bot calls) runs
 * them, so data and validation stay in one place.
 */

/** Ops tools exposed to the read key. */
const OPS_READ_TOOLS = [
  "get_dashboard_summary",
  "search_users",
  "get_user_detail",
  "get_orders",
  "get_revenue_report",
  "get_seminars",
  "get_courses",
  "get_scholarships",
  "get_automations",
  "get_event_log",
  "get_readiness_stats",
] as const;

/** Ops tools exposed to the write key. Deliberately excludes update_user,
 *  delete_user, toggle_automation and emit_event — those are guarded/destructive
 *  and belong behind a separate key (phase 5). The crawler tools are left out
 *  too: they pull untrusted web content straight into the model's context. */
const OPS_WRITE_TOOLS = ["create_seminar", "update_seminar", "send_notification"] as const;

function zodFor(prop: ToolParameterProperty): z.ZodType {
  let schema: z.ZodType;
  switch (prop.type) {
    case "number":
    case "integer":
      schema = z.number();
      break;
    case "boolean":
      schema = z.boolean();
      break;
    case "string":
      schema = prop.enum?.length
        ? z.enum(prop.enum as [string, ...string[]])
        : z.string();
      break;
    default:
      // Arrays/objects in the ops catalog are loosely typed; accept anything and
      // let the handler validate.
      schema = z.unknown();
  }
  if (prop.description) schema = schema.describe(prop.description);
  if (prop.default !== undefined) schema = schema.default(prop.default as never);
  return schema;
}

function shapeFor(def: ToolDefinition): ZodRawShape {
  const required = new Set(def.parameters.required ?? []);
  const shape: Record<string, z.ZodType> = {};
  for (const [key, prop] of Object.entries(def.parameters.properties)) {
    const schema = zodFor(prop);
    shape[key] = required.has(key) ? schema : schema.optional();
  }
  return shape as ZodRawShape;
}

function definitionFor(name: string): ToolDefinition {
  const def = OPS_TOOLS.find((t) => t.name === name);
  if (!def) throw new Error(`MCP bridge: unknown ops tool "${name}"`);
  return def;
}

export async function runOpsTool(name: string, args: unknown, auth: McpAuth): Promise<unknown> {
  const result = await executeTool(
    name,
    (args ?? {}) as Record<string, unknown>,
    { userId: auth.actorId, userName: auth.actorName },
    // The MCP client is the confirmation step (it asks the human before
    // calling a write tool), so the ops confirmation preview is skipped.
    true,
  );
  if (!result.success) throw new McpToolError(400, result.error ?? "Tool failed");
  return result.data;
}

export function registerOpsTools(server: McpServer, auth: McpAuth): void {
  for (const name of OPS_READ_TOOLS) {
    const def = definitionFor(name);
    defineTool(
      server,
      auth,
      name,
      {
        title: name,
        description: def.description,
        scope: "read",
        inputSchema: shapeFor(def),
        readOnly: true,
      },
      (args) => runOpsTool(name, args, auth),
    );
  }

  for (const name of OPS_WRITE_TOOLS) {
    const def = definitionFor(name);
    defineTool(
      server,
      auth,
      name,
      {
        title: name,
        description: def.description,
        scope: "write",
        inputSchema: shapeFor(def),
        readOnly: false,
      },
      (args) => runOpsTool(name, args, auth),
    );
  }
}
