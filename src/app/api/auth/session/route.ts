import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { adminAuth, adminDb } from "@/lib/firebase/admin";
import { COL } from "@/lib/firestore/collections";
import { assertSameOrigin, verifyAdminSession } from "@/lib/auth/guard";
import { SESSION_COOKIE, sessionCookieOptions, sessionMaxAgeSeconds } from "@/lib/auth/session";
import { errors } from "@/lib/http/errors";
import { clientIp, fail, readJson } from "@/lib/http/respond";
import { limits, rateLimit } from "@/lib/rate-limit";

const bodySchema = z.object({ idToken: z.string().min(10).max(5000) }).strict();

/** POST /api/auth/session — exchange a fresh Firebase ID token for an HttpOnly session cookie. */
export async function POST(request: NextRequest) {
  try {
    const rl = rateLimit(`login:${clientIp(request)}`, limits.loginPerMinute(), 60_000);
    if (!rl.allowed) throw errors.rateLimited(rl.retryAfterSeconds);
    assertSameOrigin(request);
    const { idToken } = bodySchema.parse(await readJson(request, 8 * 1024));

    const auth = adminAuth();
    const decoded = await auth.verifyIdToken(idToken, true).catch(() => null);
    if (!decoded) throw errors.unauthorized();
    // Only accept a token from a sign-in within the last 5 minutes.
    if (Date.now() / 1000 - decoded.auth_time > 5 * 60) throw errors.unauthorized();

    const adminDoc = await adminDb().collection(COL.adminUsers).doc(decoded.uid).get();
    if (!adminDoc.exists || adminDoc.get("isActive") !== true) {
      throw errors.forbidden("This account does not have dashboard access.");
    }

    const maxAge = sessionMaxAgeSeconds();
    const cookie = await auth.createSessionCookie(idToken, { expiresIn: maxAge * 1000 });
    const res = NextResponse.json({ ok: true, data: { role: adminDoc.get("role") } }, { headers: { "Cache-Control": "no-store" } });
    res.cookies.set(SESSION_COOKIE, cookie, sessionCookieOptions(maxAge));
    return res;
  } catch (err) {
    return fail(err, "api.auth.session.post");
  }
}

/** DELETE /api/auth/session — logout: clear the cookie and revoke refresh tokens. */
export async function DELETE(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const admin = await verifyAdminSession(request.cookies.get(SESSION_COOKIE)?.value);
    if (admin) await adminAuth().revokeRefreshTokens(admin.uid).catch(() => undefined);
    const res = NextResponse.json({ ok: true, data: null }, { headers: { "Cache-Control": "no-store" } });
    res.cookies.set(SESSION_COOKIE, "", sessionCookieOptions(0));
    return res;
  } catch (err) {
    return fail(err, "api.auth.session.delete");
  }
}
