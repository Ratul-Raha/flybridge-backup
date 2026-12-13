import { NextRequest, NextResponse } from "next/server";
import { readSession } from "@/lib/auth/session";
import { presignUpload } from "@/lib/uploads/presign";

export async function POST(request: NextRequest) {
  const session = await readSession();
  if (!session || (session.role !== "admin" && session.role !== "moderator")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const body = await request.json();
    const result = await presignUpload(body as Record<string, unknown>);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
    const { ok: _ok, ...payload } = result;
    return NextResponse.json(payload);
  } catch (error) {
    console.error("uploads presign error", error);
    const message = error instanceof Error ? error.message : "Something went wrong";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
