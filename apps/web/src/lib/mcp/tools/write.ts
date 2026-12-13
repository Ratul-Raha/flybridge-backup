import "server-only";

import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { Types } from "mongoose";
import { z } from "zod";
import { connectDb } from "@/lib/db";
import { Lead, LEAD_STATUSES, LEAD_PRIORITIES } from "@/lib/models/lead";
import { serializeLead } from "@/lib/leads";
import { LeadUpdateError, applyLeadUpdate } from "@/lib/leads/update";
import { UPLOAD_SCOPES, presignUpload } from "@/lib/uploads/presign";
import type { McpAuth } from "@/lib/mcp/auth";
import { McpToolError, defineTool } from "@/lib/mcp/tool";

export function registerWriteTools(server: McpServer, auth: McpAuth): void {
  defineTool(
    server,
    auth,
    "update_lead",
    {
      title: "Update lead",
      description:
        "Update one CRM lead: status, priority, owner, follow-up date, last-contacted date, tags, contact details or an appended note. Only the fields you pass are changed.",
      scope: "write",
      readOnly: false,
      inputSchema: {
        leadId: z.string().describe("Lead id"),
        name: z.string().optional(),
        email: z.string().optional().describe("Empty string clears the email"),
        phone: z.string().optional(),
        status: z.enum(LEAD_STATUSES).optional(),
        priority: z.enum(LEAD_PRIORITIES).optional(),
        owner: z
          .string()
          .nullable()
          .optional()
          .describe('"me", a user id, or null to unassign'),
        followUpAt: z.string().nullable().optional().describe("ISO date, or null to clear"),
        lastContactedAt: z.string().nullable().optional().describe("ISO date, or null to clear"),
        tags: z.array(z.string()).max(20).optional(),
        note: z.string().max(2000).optional().describe("Appended to the lead's notes"),
      },
    },
    async (args) => {
      if (!Types.ObjectId.isValid(args.leadId)) throw new McpToolError(400, "Invalid lead id");
      await connectDb();
      const lead = await Lead.findById(args.leadId);
      if (!lead) throw new McpToolError(404, "Lead not found");

      const { leadId: _leadId, ...body } = args;
      try {
        await applyLeadUpdate(lead, body as Record<string, unknown>, auth.actorId);
      } catch (error) {
        if (error instanceof LeadUpdateError) {
          throw new McpToolError(error.status, error.message);
        }
        throw error;
      }

      return {
        lead: serializeLead(lead as unknown as Parameters<typeof serializeLead>[0]),
      };
    },
  );

  defineTool(
    server,
    auth,
    "create_upload_url",
    {
      title: "Create upload URL",
      description:
        "Mint a short-lived direct-to-S3 PUT URL for an uploaded asset. Upload the file yourself with a PUT request (Content-Type must match), then pass the returned `ref` to `attach_asset` (courses) or to `create_resource` / `update_resource` (scope \"resources\"). Nothing is stored by this call.",
      scope: "write",
      readOnly: false,
      inputSchema: {
        name: z.string().describe("File name including extension, e.g. lesson-01.mp4"),
        size: z.number().int().positive().describe("File size in bytes"),
        contentType: z.string().optional().describe("e.g. video/mp4, application/pdf"),
        scope: z.enum(UPLOAD_SCOPES as [string, ...string[]]).default("courses"),
        use: z.enum(["file", "thumbnail"]).default("file"),
      },
    },
    async (args) => {
      const result = await presignUpload(args as Record<string, unknown>);
      if (!result.ok) throw new McpToolError(result.status, result.error);
      return {
        uploadUrl: result.uploadUrl,
        ref: result.ref,
        key: result.key,
        contentType: result.contentType,
        visibility: result.visibility,
        expiresIn: result.expiresIn,
        instructions:
          "PUT the file bytes to uploadUrl with the Content-Type header above, then call attach_asset with `ref`.",
      };
    },
  );
}
