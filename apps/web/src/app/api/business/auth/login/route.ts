import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { loginBusinessUser } from "@/lib/business/auth";
import { businessError, businessOk, clientMeta } from "@/lib/business/http";
import { rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({
  email: z.string().min(3).max(200),
  password: z.string().min(1).max(200),
});

export async function POST(request: NextRequest) {
  try {
    const body = schema.parse(await request.json());
    const limiter = rateLimit(
      `biz-login:${clientMeta(request).ip}:${body.email.toLowerCase()}`,
      12,
      15 * 60_000
    );
    if (!limiter.ok) {
      return NextResponse.json(
        { error: "Too many login attempts. Try again in a few minutes." },
        { status: 429 }
      );
    }
    const actor = await loginBusinessUser(body.email, body.password, clientMeta(request));
    return businessOk(actor);
  } catch (error) {
    return businessError(error);
  }
}
