import { NextRequest, NextResponse } from "next/server";
import { readSession } from "@/lib/auth/session";
import {
  EmailCampaignError,
  recipientsFromUsers,
  resolveContent,
  sendCampaign,
} from "@/lib/email/campaign";

const MAX_RECIPIENTS = 1000;

export async function POST(request: NextRequest) {
  const session = await readSession();
  if (!session || (session.role !== "admin" && session.role !== "moderator")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const body = await request.json().catch(() => null);

    const content = await resolveContent({
      subject: typeof body?.subject === "string" ? body.subject : "",
      html: typeof body?.html === "string" ? body.html : "",
    });

    const recipients = await recipientsFromUsers(body?.userIds, MAX_RECIPIENTS);

    const result = await sendCampaign({
      recipients,
      subject: content.subject,
      html: content.html,
      campaign: "admin-bulk",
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
    console.error("admin/users/email error", error);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
