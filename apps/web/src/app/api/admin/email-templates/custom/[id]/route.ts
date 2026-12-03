import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/admin";
import {
  updateCustomTemplate,
  deleteCustomTemplate,
} from "@/lib/automation/email-template-store";

export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  try {
    const raw = await request.json().catch(() => null);
    const result = await updateCustomTemplate(
      params.id,
      {
        name: typeof raw?.name === "string" ? raw.name : "",
        description: typeof raw?.description === "string" ? raw.description : "",
        subject: typeof raw?.subject === "string" ? raw.subject : "",
        body: typeof raw?.body === "string" ? raw.body : "",
      },
      session.userId
    );
    if (!result.ok) {
      return NextResponse.json({ error: result.error ?? "Update failed" }, { status: 400 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("email-templates custom PUT error", error);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  try {
    const result = await deleteCustomTemplate(params.id);
    if (!result.ok) {
      return NextResponse.json({ error: result.error ?? "Delete failed" }, { status: 400 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("email-templates custom DELETE error", error);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
