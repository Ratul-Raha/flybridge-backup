import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/admin";
import {
  EmailCampaignError,
  recipientsFromAudience,
  resolveContent,
  sendCampaign,
  type EmailAudience,
} from "@/lib/email/campaign";

const MAX_RECIPIENTS = 5000;

export async function POST(request: NextRequest) {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  try {
    const body = await request.json().catch(() => null);

    const content = await resolveContent({
      subject: typeof body?.subject === "string" ? body.subject : "",
      html: typeof body?.html === "string" ? body.html : "",
      templateId: typeof body?.templateId === "string" ? body.templateId : undefined,
    });

    const rawAudience = body?.audience;
    const audience: EmailAudience =
      rawAudience && typeof rawAudience === "object" && "type" in rawAudience
        ? (rawAudience as EmailAudience)
        : { type: "all" };

    const recipients = await recipientsFromAudience(audience, MAX_RECIPIENTS);

    const result = await sendCampaign({
      recipients,
      subject: content.subject,
      html: content.html,
      templateId: content.templateId,
      campaign: typeof body?.campaign === "string" ? body.campaign : content.templateId,
      kind: "bulk",
      triggeredBy: session.userId,
    });

    return NextResponse.json({
      ok: result.ok,
      sent: result.sent,
      total: result.total,
      failed: result.failed,
      ...(result.error ? { error: result.error } : {}),
    });
  } catch (error) {
    if (error instanceof EmailCampaignError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("admin/email/send error", error);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
