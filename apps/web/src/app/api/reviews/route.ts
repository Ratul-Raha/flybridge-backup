import { NextRequest, NextResponse } from "next/server";
import { connectDb } from "@/lib/db";
import { readSession } from "@/lib/auth/session";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { PlatformReview } from "@/lib/models/platform-review";
import { getPlatformReviewStats, getPlatformReviews } from "@/lib/platform-reviews";

export const dynamic = "force-dynamic";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^\+?[\d][\d\s().-]{6,}$/;

function clean(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(searchParams.get("limit") || "12", 10) || 12));

    const [stats, list] = await Promise.all([
      getPlatformReviewStats(),
      getPlatformReviews(page, limit),
    ]);

    return NextResponse.json({ stats, ...list });
  } catch (error) {
    console.error("platform reviews GET error", error);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const limited = rateLimit(`platform-review:${clientIp(request)}`, 5, 10 * 60_000);
    if (!limited.ok) {
      return NextResponse.json(
        { error: "Too many reviews submitted. Please try again later." },
        { status: 429 }
      );
    }

    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;

    if (typeof body.website === "string" && body.website.trim()) {
      return NextResponse.json({ ok: true });
    }

    const rating = Number(body.rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return NextResponse.json(
        { error: "Rating must be an integer between 1 and 5" },
        { status: 400 }
      );
    }

    const name = clean(body.name, 120);
    if (!name) {
      return NextResponse.json({ error: "Please enter your name" }, { status: 400 });
    }

    const session = await readSession();
    let email = clean(body.email, 200).toLowerCase();
    const phone = clean(body.phone, 40);

    if (!email && session?.email) {
      email = session.email.trim().toLowerCase();
    }

    if (email && !EMAIL_RE.test(email)) {
      return NextResponse.json({ error: "Please enter a valid email address" }, { status: 400 });
    }
    if (phone && !PHONE_RE.test(phone)) {
      return NextResponse.json({ error: "Please enter a valid phone number" }, { status: 400 });
    }
    if (!email && !phone) {
      return NextResponse.json(
        { error: "Please add an email address or phone number" },
        { status: 400 }
      );
    }

    const text = clean(body.text, 2000);

    await connectDb();

    const existing = session?.userId
      ? await PlatformReview.findOne({ user: session.userId })
      : null;

    if (existing) {
      existing.set({
        name,
        email: email || existing.email,
        phone: phone || existing.phone,
        rating,
        text,
        source: "app",
        status: "approved",
      });
      await existing.save();
      return NextResponse.json({ ok: true, updated: true });
    }

    await PlatformReview.create({
      name,
      email: email || undefined,
      phone: phone || undefined,
      rating,
      text,
      source: "app",
      status: "approved",
      user: session?.userId || undefined,
    });

    return NextResponse.json({ ok: true, created: true }, { status: 201 });
  } catch (error) {
    console.error("platform reviews POST error", error);
    return NextResponse.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 }
    );
  }
}
