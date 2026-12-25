import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { BusinessError } from "@/lib/business/errors";

export function businessError(error: unknown) {
  if (error instanceof BusinessError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  if (error instanceof ZodError) {
    return NextResponse.json(
      { error: "Validation failed", details: error.issues.map((i) => ({ path: i.path.join("."), message: i.message })) },
      { status: 400 }
    );
  }
  console.error("[business] request error", error);
  return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
}

export function businessOk(data: unknown, status = 200) {
  return NextResponse.json({ data }, { status });
}

export function clientMeta(request: Request) {
  return {
    ip: request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "",
    userAgent: request.headers.get("user-agent") ?? "",
  };
}
