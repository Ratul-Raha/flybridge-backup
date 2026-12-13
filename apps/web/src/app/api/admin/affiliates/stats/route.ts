import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/admin";
import { getAffiliateStats } from "@/lib/affiliates/stats";

export async function GET() {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  try {
    return NextResponse.json(await getAffiliateStats());
  } catch (error) {
    console.error("admin affiliates stats GET error", error);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
