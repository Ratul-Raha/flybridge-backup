import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/admin";
import {
  createCustomTemplate,
  listCustomTemplates,
} from "@/lib/automation/email-template-store";

export async function GET() {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  try {
    const templates = await listCustomTemplates();
    return NextResponse.json({ templates });
  } catch (error) {
    console.error("email-templates custom GET error", error);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  try {
    const raw = await request.json().catch(() => null);
    const result = await createCustomTemplate(
      {
        name: typeof raw?.name === "string" ? raw.name : "",
        description: typeof raw?.description === "string" ? raw.description : "",
        subject: typeof raw?.subject === "string" ? raw.subject : "",
        body: typeof raw?.body === "string" ? raw.body : "",
      },
      session.userId
    );
    if (!result.ok) {
      return NextResponse.json({ error: result.error ?? "Create failed" }, { status: 400 });
    }
    return NextResponse.json({ ok: true, id: result.id });
  } catch (error) {
    console.error("email-templates custom POST error", error);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
