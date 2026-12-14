import "server-only";
import { randomBytes } from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import type { AdminContext } from "@/lib/auth/guard";
import { adminAuth, adminDb } from "@/lib/firebase/admin";
import { COL } from "@/lib/firestore/collections";
import { bool, str, ts } from "@/lib/firestore/convert";
import { errors } from "@/lib/http/errors";
import { audit } from "@/services/audit";
import { ROLES, type AdminUser, type Role } from "@/types";

function fromDoc(uid: string, d: FirebaseFirestore.DocumentData): AdminUser {
  return {
    uid,
    email: str(d.email),
    role: ROLES.includes(d.role) ? (d.role as Role) : "analyst",
    isActive: bool(d.isActive, false),
    createdAt: ts(d.createdAt),
    updatedAt: ts(d.updatedAt),
  };
}

export async function listAdminUsers(): Promise<AdminUser[]> {
  const snap = await adminDb().collection(COL.adminUsers).orderBy("createdAt", "asc").get();
  return snap.docs.map((d) => fromDoc(d.id, d.data()));
}

/**
 * Creates (or links) a Firebase Auth account with a random password nobody
 * knows, and returns a one-time password-setup link for the new admin.
 * There is no public sign-up and no default credential.
 */
export async function createAdminUser(email: string, role: Role, actor: AdminContext) {
  const auth = adminAuth();
  let uid: string;
  try {
    uid = (await auth.getUserByEmail(email)).uid;
  } catch {
    const user = await auth.createUser({ email, password: randomBytes(24).toString("base64url"), emailVerified: false });
    uid = user.uid;
  }
  const ref = adminDb().collection(COL.adminUsers).doc(uid);
  const existing = await ref.get();
  if (existing.exists) throw errors.conflict("ADMIN_EXISTS", "This email already has dashboard access.");
  await ref.set({
    uid,
    email,
    role,
    isActive: true,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
    createdBy: actor.uid,
  });
  const appUrl = process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL;
  const resetLink = await auth.generatePasswordResetLink(
    email,
    appUrl ? { url: `${appUrl.replace(/\/$/, "")}/admin/login` } : undefined,
  );
  await audit(actor, "admin.create", uid, { email, role });
  return { user: fromDoc(uid, (await ref.get()).data()!), passwordSetupLink: resetLink };
}

export async function updateAdminUser(uid: string, patch: { role?: Role; isActive?: boolean }, actor: AdminContext) {
  if (uid === actor.uid && (patch.isActive === false || (patch.role && patch.role !== actor.role))) {
    throw errors.badRequest("You cannot deactivate yourself or change your own role.");
  }
  const ref = adminDb().collection(COL.adminUsers).doc(uid);
  const snap = await ref.get();
  if (!snap.exists) throw errors.notFound("Admin user");
  await ref.update({ ...patch, updatedAt: FieldValue.serverTimestamp() });
  if (patch.isActive === false || patch.role) {
    // Force re-login so the new role / deactivation applies immediately.
    await adminAuth().revokeRefreshTokens(uid).catch(() => undefined);
  }
  await audit(actor, "admin.update", uid, patch);
  return fromDoc(uid, (await ref.get()).data()!);
}
