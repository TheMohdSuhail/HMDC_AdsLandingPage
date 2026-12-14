import "server-only";
import { FieldValue } from "firebase-admin/firestore";
import type { AdminContext } from "@/lib/auth/guard";
import { adminDb } from "@/lib/firebase/admin";
import { COL } from "@/lib/firestore/collections";
import { logError } from "@/lib/http/log";

/** Append-only record of who changed what. Failures are logged, never fatal. */
export async function audit(
  admin: AdminContext,
  action: string,
  targetId: string,
  details: Record<string, unknown> = {},
): Promise<void> {
  try {
    await adminDb().collection(COL.auditLog).add({
      action,
      targetId,
      details,
      uid: admin.uid,
      email: admin.email,
      at: FieldValue.serverTimestamp(),
    });
  } catch (err) {
    logError("audit", err);
  }
}
