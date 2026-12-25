import "server-only";

import crypto from "crypto";
import { connectDb } from "@/lib/db";
import { BusinessUser } from "@/lib/business/models";
import { ensureBootstrapSuperAdmin } from "@/lib/business/auth";

export type BusinessMcpScope = "read" | "write";
export type BusinessMcpAuth = {
  scope: BusinessMcpScope;
  keyId: string;
  actor: {
    userId: string;
    name: string;
    email: string;
    globalRole: "super_admin" | "member";
  };
};

export class BusinessMcpAuthError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function timingSafeEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export async function requireBusinessMcpAuth(request: Request): Promise<BusinessMcpAuth> {
  const env = process.env;
  const readKey = env.BUSINESS_MCP_READ_KEY?.trim() ?? "";
  const writeKey = env.BUSINESS_MCP_WRITE_KEY?.trim() ?? env.BUSINESS_MCP_KEY?.trim() ?? "";
  if (!readKey && !writeKey) {
    throw new BusinessMcpAuthError(503, "Business MCP is not configured on this server");
  }
  const header = request.headers.get("authorization") ?? "";
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  const presented = match ? match[1].trim() : "";
  if (!presented) throw new BusinessMcpAuthError(401, "Missing bearer key");

  let scope: BusinessMcpScope | null = null;
  if (writeKey && timingSafeEquals(presented, writeKey)) scope = "write";
  else if (readKey && timingSafeEquals(presented, readKey)) scope = "read";
  if (!scope) throw new BusinessMcpAuthError(401, "Invalid bearer key");

  await ensureBootstrapSuperAdmin();
  await connectDb();
  const email = (env.BUSINESS_MCP_ACTOR_EMAIL ?? "dev@flybridgeedu.com").trim().toLowerCase();
  const user = await BusinessUser.findOne({ email, status: "active" })
    .select("name email globalRole")
    .lean();
  if (!user) {
    throw new BusinessMcpAuthError(503, "Business MCP actor account does not exist");
  }

  return {
    scope,
    keyId: crypto.createHash("sha256").update(presented).digest("hex").slice(0, 12),
    actor: {
      userId: String(user._id),
      name: user.name,
      email: user.email,
      globalRole: user.globalRole as "super_admin" | "member",
    },
  };
}
