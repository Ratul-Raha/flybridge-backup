import { NextRequest, NextResponse } from "next/server";
import { connectDb } from "@/lib/db";
import { requireAdmin } from "@/lib/auth/admin";
import { Lead } from "@/lib/models/lead";
import { getLeadDetail, serializeLead } from "@/lib/leads";
import { LeadUpdateError, applyLeadUpdate } from "@/lib/leads/update";
import type { LeadDoc } from "@/lib/models/lead";

export const dynamic = "force-dynamic";

export async function GET(_request: NextRequest, { params }: { params: { id: string } }) {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  try {
    const detail = await getLeadDetail(params.id);
    if (!detail) return NextResponse.json({ error: "Lead not found" }, { status: 404 });
    return NextResponse.json(detail);
  } catch (error) {
    console.error("admin lead detail GET error", error);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  try {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    await connectDb();
    const lead = await Lead.findById(params.id);
    if (!lead) return NextResponse.json({ error: "Lead not found" }, { status: 404 });

    await applyLeadUpdate(lead, body, session.userId);

    return NextResponse.json({
      lead: serializeLead(lead as unknown as LeadDoc & Parameters<typeof serializeLead>[0]),
    });
  } catch (error) {
    if (error instanceof LeadUpdateError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    if ((error as { code?: number })?.code === 11000) {
      return NextResponse.json({ error: "A lead with that email already exists" }, { status: 409 });
    }
    console.error("admin lead PATCH error", error);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}

export async function DELETE(_request: NextRequest, { params }: { params: { id: string } }) {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  try {
    await connectDb();
    const lead = await Lead.findById(params.id);
    if (!lead) return NextResponse.json({ error: "Lead not found" }, { status: 404 });
    await lead.deleteOne();
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("admin lead DELETE error", error);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
