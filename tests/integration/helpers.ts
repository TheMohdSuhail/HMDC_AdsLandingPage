import { NextRequest } from "next/server";
import { adminAuth, adminDb } from "@/lib/firebase/admin";
import { COL, SETTINGS_DOC } from "@/lib/firestore/collections";
import { resetRateLimits } from "@/lib/rate-limit";
import type { Role } from "@/types";

export const PROJECT = process.env.GCLOUD_PROJECT || "demo-herbalmaza";
export const ORIGIN = "http://localhost:3000";

export function requireEmulators() {
  if (!process.env.FIRESTORE_EMULATOR_HOST || !process.env.FIREBASE_AUTH_EMULATOR_HOST) {
    throw new Error("Integration tests must run under the Firebase emulators: npm run test:integration");
  }
}

export async function resetAll() {
  requireEmulators();
  resetRateLimits();
  const fs = process.env.FIRESTORE_EMULATOR_HOST;
  const au = process.env.FIREBASE_AUTH_EMULATOR_HOST;
  const r1 = await fetch(`http://${fs}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: "DELETE" });
  const r2 = await fetch(`http://${au}/emulator/v1/projects/${PROJECT}/accounts`, { method: "DELETE" });
  if (!r1.ok || !r2.ok) throw new Error("Could not reset emulators");
}

/** Creates a real Auth user + admin_users doc and returns a real session cookie header. */
export async function sessionFor(role: Role, opts: { active?: boolean; email?: string } = {}) {
  const email = opts.email ?? `${role}-${Math.random().toString(36).slice(2, 8)}@herbalmaza.test`;
  const password = "Test-Only-Pa55word!";
  const user = await adminAuth().createUser({ email, password });
  await adminDb().collection(COL.adminUsers).doc(user.uid).set({ uid: user.uid, email, role, isActive: opts.active ?? true, createdAt: new Date(), updatedAt: new Date() });
  const res = await fetch(`http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake-api-key`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password, returnSecureToken: true }),
  });
  const { idToken } = (await res.json()) as { idToken: string };
  const cookie = await adminAuth().createSessionCookie(idToken, { expiresIn: 60 * 60 * 1000 });
  return { uid: user.uid, email, idToken, cookie: `__session=${cookie}` };
}

type Opts = { method?: string; json?: unknown; cookie?: string; origin?: string | null; headers?: Record<string, string>; ip?: string };

export function req(path: string, o: Opts = {}) {
  const headers: Record<string, string> = { ...(o.headers ?? {}) };
  if (o.json !== undefined) headers["content-type"] = "application/json";
  if (o.cookie) headers.cookie = o.cookie;
  if (o.origin !== null && (o.method ?? "GET") !== "GET") headers.origin = o.origin ?? ORIGIN;
  headers["x-forwarded-for"] = o.ip ?? "203.0.113.7";
  headers["user-agent"] ??= "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile/15E148";
  return new NextRequest(new URL(path, ORIGIN), {
    method: o.method ?? "GET",
    headers,
    body: o.json !== undefined ? JSON.stringify(o.json) : undefined,
  });
}

export const ctx = <K extends string>(key: K, value: string) => ({ params: Promise.resolve({ [key]: value } as Record<K, string>) });

export async function body<T = unknown>(res: Response): Promise<{ status: number; ok: boolean; data: T; error?: { code: string; message: string; details?: unknown } }> {
  const j = (await res.json()) as { ok: boolean; data: T; error?: { code: string; message: string; details?: unknown } };
  return { status: res.status, ...j };
}

export async function setDefaultNumber(id: string | null) {
  await adminDb().collection(COL.settings).doc(SETTINGS_DOC).set({ defaultNumberId: id }, { merge: true });
}

/** Wait for fire-and-forget writes (none expected, but keeps tests deterministic). */
export const tick = () => new Promise((r) => setTimeout(r, 50));
