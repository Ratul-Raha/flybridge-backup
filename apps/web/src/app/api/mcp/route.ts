import { NextRequest, NextResponse } from "next/server";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { McpAuthError, requireMcpAuth } from "@/lib/mcp/auth";
import { createMcpServer } from "@/lib/mcp/server";
import { rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
/** Slowest tool is a report or a crawl-free course write; keep headroom. */
export const maxDuration = 120;

/** Requests per minute per MCP key. In-memory, so per process — a VPS running
 *  one `next start` shares it; several workers each get their own budget. */
const RATE_LIMIT = 120;
const RATE_WINDOW_MS = 60_000;

async function handle(request: NextRequest): Promise<Response> {
  let auth;
  try {
    auth = await requireMcpAuth(request);
  } catch (error) {
    if (error instanceof McpAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("[mcp] auth error", error);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }

  const limit = rateLimit(`mcp:${auth.keyId}`, RATE_LIMIT, RATE_WINDOW_MS);
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Too many MCP requests" },
      { status: 429, headers: { "Retry-After": String(RATE_WINDOW_MS / 1000) } },
    );
  }

  const transport = new WebStandardStreamableHTTPServerTransport({
    // Stateless: no session id is issued or validated, so every request is
    // self-contained and safe to serve from any worker.
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });

  const server = createMcpServer(auth);
  await server.connect(transport);

  try {
    return await transport.handleRequest(request);
  } catch (error) {
    console.error("[mcp] transport error", error);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  return handle(request);
}

export async function GET(request: NextRequest) {
  return handle(request);
}

export async function DELETE(request: NextRequest) {
  return handle(request);
}
