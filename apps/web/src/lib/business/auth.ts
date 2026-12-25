import "server-only";

import crypto from "crypto";
import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { connectDb } from "@/lib/db";
import {
  BUSINESS_SESSION_COOKIE,
  BUSINESS_SESSION_MAX_AGE,
  sessionCookieOptions,
  type BusinessGlobalRole,
  type ProjectRole,
} from "@/lib/business/constants";
import { hashPassword, verifyPassword } from "@/lib/business/password";
import { BusinessProjectMember, BusinessSession, BusinessUser } from "@/lib/business/models";
import { BusinessError } from "@/lib/business/errors";

export type BusinessActor = {
  userId: string;
  name: string;
  email: string;
  globalRole: BusinessGlobalRole;
  sessionId: string;
  mustChangePassword: boolean;
};

export class BusinessAuthError extends BusinessError {}

export { BUSINESS_SESSION_COOKIE };

function getSecret(): Uint8Array {
  const secret = process.env.BUSINESS_AUTH_SECRET || process.env.AUTH_SECRET;
  if (!secret) throw new Error("BUSINESS_AUTH_SECRET (or AUTH_SECRET) not configured");
  return new TextEncoder().encode(`${secret}:flybridge-business`);
}

export const DEFAULT_POSITIONS = [
  { name: "Owner", description: "Accountable for overall project outcomes" },
  { name: "CTO", description: "Technical direction and architecture" },
  { name: "Marketer", description: "Growth, campaigns, and acquisition" },
  { name: "Product Manager", description: "Roadmap, delivery, and prioritization" },
  { name: "Operations Lead", description: "Processes, people, and execution" },
  { name: "Sales Lead", description: "Revenue, partnerships, and pipeline" },
  { name: "Finance Lead", description: "Budget, margin, and reporting" },
  { name: "Content Lead", description: "Editorial, brand, and publishing" },
];

/** Creates the first Super Admin once, when the business user collection is empty. */
export async function ensureBootstrapSuperAdmin(): Promise<void> {
  if (process.env.BUSINESS_BOOTSTRAP_ENABLED === "false") return;
  await connectDb();
  const count = await BusinessUser.estimatedDocumentCount();
  if (count > 0) return;
  await BusinessUser.create({
    name: process.env.BUSINESS_BOOTSTRAP_SUPER_ADMIN_NAME ?? "Goutom Dash",
    email: (process.env.BUSINESS_BOOTSTRAP_SUPER_ADMIN_EMAIL ?? "dev@flybridgeedu.com").toLowerCase(),
    passwordHash: hashPassword(process.env.BUSINESS_BOOTSTRAP_SUPER_ADMIN_PASSWORD ?? "123456"),
    globalRole: "super_admin",
    status: "active",
    mustChangePassword: true,
  });
}

export async function loginBusinessUser(
  email: string,
  password: string,
  meta: { ip?: string; userAgent?: string } = {}
): Promise<BusinessActor> {
  await ensureBootstrapSuperAdmin();
  await connectDb();
  const normalized = email.trim().toLowerCase();
  const user = await BusinessUser.findOne({ email: normalized });
  if (!user || !verifyPassword(password, user.passwordHash)) {
    throw new BusinessAuthError(401, "Invalid email or password");
  }
  if (user.status !== "active") {
    throw new BusinessAuthError(403, "Account is suspended");
  }

  const sessionId = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + BUSINESS_SESSION_MAX_AGE * 1000);
  await BusinessSession.create({
    userId: user._id,
    sessionId,
    expiresAt,
    lastSeenAt: new Date(),
    ip: meta.ip ?? "",
    userAgent: meta.userAgent ?? "",
  });
  await BusinessUser.updateOne({ _id: user._id }, { $set: { lastLoginAt: new Date() } });

  const token = await new SignJWT({ email: user.email, name: user.name, sessionId })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user._id.toString())
    .setIssuedAt()
    .setExpirationTime(`${BUSINESS_SESSION_MAX_AGE}s`)
    .sign(getSecret());
  cookies().set(BUSINESS_SESSION_COOKIE, token, sessionCookieOptions());

  return {
    userId: user._id.toString(),
    name: user.name,
    email: user.email,
    globalRole: user.globalRole as BusinessGlobalRole,
    sessionId,
    mustChangePassword: Boolean(user.mustChangePassword),
  };
}

export async function destroyBusinessSession(): Promise<void> {
  const token = cookies().get(BUSINESS_SESSION_COOKIE)?.value;
  if (token) {
    try {
      const { payload } = await jwtVerify(token, getSecret());
      await connectDb();
      await BusinessSession.deleteOne({
        userId: payload.sub,
        sessionId: payload.sessionId,
      });
    } catch {
      // Invalid cookie — just clear it.
    }
  }
  cookies().delete(BUSINESS_SESSION_COOKIE);
}

export async function getBusinessSession(): Promise<BusinessActor | null> {
  const token = cookies().get(BUSINESS_SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getSecret());
    await connectDb();
    const user = await BusinessUser.findById(payload.sub)
      .select("name email globalRole status mustChangePassword")
      .lean();
    if (!user || user.status !== "active") return null;
    const sessionId = String(payload.sessionId ?? "");
    if (!sessionId) return null;
    const session = await BusinessSession.findOne({ userId: payload.sub, sessionId }).lean();
    if (!session) return null;
    return {
      userId: String(user._id),
      name: user.name,
      email: user.email,
      globalRole: user.globalRole as BusinessGlobalRole,
      sessionId,
      mustChangePassword: Boolean(user.mustChangePassword),
    };
  } catch {
    return null;
  }
}

export async function requireBusinessSession(): Promise<BusinessActor> {
  const actor = await getBusinessSession();
  if (!actor) throw new BusinessAuthError(401, "Business sign-in required");
  return actor;
}

export async function requireSuperAdmin(): Promise<BusinessActor> {
  const actor = await requireBusinessSession();
  if (actor.globalRole !== "super_admin") {
    throw new BusinessAuthError(403, "Super Admin access required");
  }
  return actor;
}

/** Resolves a member's project role. Super Admins always have full access. */
export type BusinessPermissionActor = Pick<BusinessActor, "userId" | "globalRole">;

export async function getProjectRole(
  actor: BusinessPermissionActor,
  projectId: string
): Promise<ProjectRole | "super_admin" | null> {
  if (actor.globalRole === "super_admin") return "super_admin";
  await connectDb();
  const membership = await BusinessProjectMember.findOne({
    projectId,
    userId: actor.userId,
    removedAt: null,
  })
    .select("projectRole")
    .lean();
  return membership ? (membership.projectRole as ProjectRole) : null;
}

export async function requireProjectAccess(
  actor: BusinessPermissionActor,
  projectId: string,
  allowed: ProjectRole[] = ["project_owner", "project_lead", "contributor", "viewer"]
): Promise<ProjectRole | "super_admin"> {
  const role = await getProjectRole(actor, projectId);
  if (!role || (role !== "super_admin" && !allowed.includes(role))) {
    throw new BusinessAuthError(403, "You do not have access to this project");
  }
  return role;
}

export function canWriteProject(role: ProjectRole | "super_admin"): boolean {
  return role === "super_admin" || role === "project_owner" || role === "project_lead" || role === "contributor";
}

export function canManageProject(role: ProjectRole | "super_admin"): boolean {
  return role === "super_admin" || role === "project_owner" || role === "project_lead";
}
