import "server-only";
import type { NextRequest } from "next/server";
import { adminAuth, adminDb } from "@/lib/firebase/admin";
import { COL } from "@/lib/firestore/collections";
import { errors } from "@/lib/http/errors";
import { clientIp } from "@/lib/http/respond";
import { limits, rateLimit } from "@/lib/rate-limit";
import { ROLES, type Role } from "@/types";
import { can, type Permission } from "./roles";
import { SESSION_COOKIE } from "./session";

export interface AdminContext {
  uid: string;
  email: string;
  role: Role;
}

/** Verify a Firebase session cookie and the matching active admin_users record. */
export async function verifyAdminSession(cookieValue: string | undefined | null): Promise<AdminContext | null> {
  if (!cookieValue) return null;
  let uid: string;
  let email: string;
  try {
    // checkRevoked=true: logout and disabled accounts take effect immediately.
    const decoded = await adminAuth().verifySessionCookie(cookieValue, true);
    uid = decoded.uid;
    email = decoded.email ?? "";
  } catch {
    return null;
  }
  const snap = await adminDb().collection(COL.adminUsers).doc(uid).get();
  if (!snap.exists) return null;
  const data = snap.data()!;
  const role = data.role as Role;
  if (data.isActive !== true || !ROLES.includes(role)) return null;
  return { uid, email: (data.email as string) || email, role };
}

function allowedOrigins(request: Request): Set<string> {
  const set = new Set<string>();
  const app = process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL;
  if (app) {
    try {
      set.add(new URL(app).origin);
    } catch {
      /* ignore malformed */
    }
  }
  for (const o of (process.env.ADMIN_ALLOWED_ORIGINS ?? "").split(",")) if (o.trim()) set.add(o.trim());
  // Same-origin requests on preview deployments.
  const host = request.headers.get("host");
  if (host) {
    set.add(`https://${host}`);
    if (process.env.NODE_ENV !== "production") set.add(`http://${host}`);
  }
  return set;
}

/**
 * CSRF defence for state-changing admin requests: the session cookie is
 * SameSite=Strict and, in addition, the Origin header must match this app.
 */
export function assertSameOrigin(request: Request): void {
  const method = request.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") return;
  const origin = request.headers.get("origin");
  if (!origin || !allowedOrigins(request).has(origin)) {
    throw errors.forbidden("Request origin not allowed.");
  }
}

/** Use at the top of every /api/admin handler. Throws AppError on failure. */
export async function requireAdmin(request: NextRequest, permission: Permission = "view"): Promise<AdminContext> {
  const rl = rateLimit(`admin:${clientIp(request)}`, limits.adminPerMinute(), 60_000);
  if (!rl.allowed) throw errors.rateLimited(rl.retryAfterSeconds);
  assertSameOrigin(request);
  const admin = await verifyAdminSession(request.cookies.get(SESSION_COOKIE)?.value);
  if (!admin) throw errors.unauthorized();
  if (!can(admin.role, permission)) throw errors.forbidden();
  return admin;
}
