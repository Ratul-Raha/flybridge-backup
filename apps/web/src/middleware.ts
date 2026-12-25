import { NextResponse, type NextRequest } from "next/server";
import { jwtVerify } from "jose";
import { SESSION_COOKIE } from "@/lib/auth/constants";
import { requiresPhone } from "@/lib/phone-requirement";
import type { AccountType } from "@/lib/roles";

const BUSINESS_SESSION_COOKIE = "flybridge_business_session";

const EXEMPT_PATHS = new Set([
  "/login",
  "/logout",
  "/complete-profile",
  "/api/auth/google",
  "/api/auth/session",
  "/api/auth/phone",
  "/api/auth/logout",
]);

async function guardBusiness(request: NextRequest, isApi: boolean): Promise<Response | null> {
  const { pathname } = request.nextUrl;
  // MCP authenticates with its own bearer keys, not a browser session cookie.
  if (isApi && pathname === "/api/business/mcp") return null;
  const publicPath = isApi ? "/api/business/auth/login" : "/business/login";
  if (pathname === publicPath) return null;

  const deny = () =>
    isApi
      ? NextResponse.json({ error: "Business sign-in required" }, { status: 401 })
      : NextResponse.redirect(new URL("/business/login", request.url));

  const token = request.cookies.get(BUSINESS_SESSION_COOKIE)?.value;
  if (!token) return deny();
  const secret = process.env.BUSINESS_AUTH_SECRET || process.env.AUTH_SECRET;
  if (!secret) return deny();
  try {
    await jwtVerify(token, new TextEncoder().encode(`${secret}:flybridge-business`));
    return null;
  } catch {
    return deny();
  }
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isBusinessPage = pathname === "/business" || pathname.startsWith("/business/");
  const isBusinessApi = pathname === "/api/business" || pathname.startsWith("/api/business/");

  if (isBusinessPage || isBusinessApi) {
    const blocked = await guardBusiness(request, isBusinessApi);
    if (blocked) return blocked;
    // Business routes are fully isolated from the student phone gate and auth.
    return NextResponse.next();
  }

  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (!token) return NextResponse.next();

  const secret = process.env.AUTH_SECRET;
  if (!secret) return NextResponse.next();

  let payload;
  try {
    ({ payload } = await jwtVerify(token, new TextEncoder().encode(secret)));
  } catch {
    return NextResponse.next();
  }

  const role = (payload.role as AccountType | undefined) ?? "user";
  const phone = (payload.phone as string | null | undefined) ?? null;
  if (!requiresPhone(role, phone)) return NextResponse.next();

  if (EXEMPT_PATHS.has(pathname)) return NextResponse.next();

  if (pathname.startsWith("/api/")) {
    return NextResponse.json(
      { error: "A phone number is required to continue." },
      { status: 403 }
    );
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff|woff2|ttf|otf)$).*)",
  ],
};
