import "server-only";

import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { ZodRawShape, z } from "zod";
import type { McpAuth, McpScope } from "@/lib/mcp/auth";
import { recordMcpCall } from "@/lib/mcp/audit";

/** An error whose message is safe to hand back to the MCP client. */
export class McpToolError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = "McpToolError";
    this.status = status;
  }
}

export type ToolConfig<Shape extends ZodRawShape> = {
  title: string;
  description: string;
  scope: McpScope;
  inputSchema?: Shape;
  /** Hints shown to clients so they can ask the human before calling. */
  readOnly?: boolean;
  destructive?: boolean;
  idempotent?: boolean;
};

function safeMessage(error: unknown): string {
  if (error instanceof McpToolError) return error.message;
  console.error("[mcp] tool error", error);
  // Never leak stack traces, env values or raw driver errors to the client.
  return "Tool execution failed";
}

/**
 * Register one tool on the MCP server with the three things every tool needs:
 * scope enforcement (the read key cannot write), audit logging, and sanitized
 * errors.
 */
export function defineTool<Shape extends ZodRawShape = Record<string, never>>(
  server: McpServer,
  auth: McpAuth,
  name: string,
  config: ToolConfig<Shape>,
  handler: (args: z.output<z.ZodObject<Shape>>) => Promise<unknown>,
): void {
  server.registerTool(
    name,
    {
      title: config.title,
      description: config.description,
      inputSchema: config.inputSchema ?? ({} as Shape),
      annotations: {
        title: config.title,
        readOnlyHint: config.readOnly ?? config.scope === "read",
        destructiveHint: config.destructive ?? false,
        idempotentHint: config.idempotent ?? config.scope === "read",
        openWorldHint: false,
      },
    },
    (async (args: unknown) => {
      const started = Date.now();
      try {
        if (config.scope === "write" && auth.scope !== "write") {
          throw new McpToolError(
            403,
            `Forbidden: "${name}" needs the MCP write key (MCP_ADMIN_WRITE_KEY)`,
          );
        }
        const data = await handler((args ?? {}) as z.output<z.ZodObject<Shape>>);
        await recordMcpCall({
          auth,
          tool: name,
          args,
          status: "success",
          result: data,
          durationMs: Date.now() - started,
        });
        return {
          content: [{ type: "text" as const, text: JSON.stringify(data ?? null, null, 2) }],
        };
      } catch (error) {
        const message = safeMessage(error);
        await recordMcpCall({
          auth,
          tool: name,
          args,
          status: "error",
          error: message,
          durationMs: Date.now() - started,
        });
        return {
          content: [{ type: "text" as const, text: message }],
          isError: true,
        };
      }
    }) as never,
  );
}
