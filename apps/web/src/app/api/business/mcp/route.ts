import { NextRequest, NextResponse } from "next/server";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { BusinessMcpAuthError, requireBusinessMcpAuth } from "@/lib/business/mcp-auth";
import { createBusinessMcpServer } from "@/lib/business/mcp-server";
import { rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

async function handle(request: NextRequest): Promise<Response> {
  let auth;
  try {
    auth = await requireBusinessMcpAuth(request);
  } catch (error) {
    if (error instanceof BusinessMcpAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("[business-mcp] auth error", error);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
  const limit = rateLimit(`business-mcp:${auth.keyId}`, 120, 60_000);
  if (!limit.ok) {
    return NextResponse.json({ error: "Too many MCP requests" }, { status: 429 });
  }
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  const server = createBusinessMcpServer(auth);
  await server.connect(transport);
  try {
    return await transport.handleRequest(request);
  } catch (error) {
    console.error("[business-mcp] transport error", error);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}

export const POST = handle;
export const GET = handle;
export const DELETE = handle;
