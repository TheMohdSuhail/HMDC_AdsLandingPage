import "server-only";
import { cert, getApp, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth, type Auth } from "firebase-admin/auth";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { getStorage, type Storage } from "firebase-admin/storage";

/**
 * Firebase Admin SDK — server only. Credentials come from environment
 * variables that are never prefixed NEXT_PUBLIC_ and never reach the browser.
 * Admin SDK calls bypass Firestore security rules, so every route that uses it
 * must do its own authorisation (see src/lib/auth/guard.ts).
 */

// Next.js bundles this module separately per route while firebase-admin itself is a
// single shared instance, so the "already configured" flag must be process-wide.
const CONFIGURED = Symbol.for("herbalmaza.firestore.configured");
const g = globalThis as typeof globalThis & { [CONFIGURED]?: boolean };

function usingEmulator(): boolean {
  return !!process.env.FIRESTORE_EMULATOR_HOST || !!process.env.FIREBASE_AUTH_EMULATOR_HOST;
}

export function getAdminApp(): App {
  if (getApps().length) return getApp();
  const projectId = process.env.FIREBASE_ADMIN_PROJECT_ID || process.env.GCLOUD_PROJECT;
  const storageBucket = process.env.FIREBASE_STORAGE_BUCKET || process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET;

  if (usingEmulator()) {
    return initializeApp({ projectId: projectId || "demo-herbalmaza", storageBucket });
  }

  const clientEmail = process.env.FIREBASE_ADMIN_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_ADMIN_PRIVATE_KEY?.replace(/\\n/g, "\n");
  if (!projectId || !clientEmail || !privateKey) {
    throw new Error(
      "Firebase Admin is not configured. Set FIREBASE_ADMIN_PROJECT_ID, FIREBASE_ADMIN_CLIENT_EMAIL and FIREBASE_ADMIN_PRIVATE_KEY.",
    );
  }
  return initializeApp({ credential: cert({ projectId, clientEmail, privateKey }), projectId, storageBucket });
}

export function adminDb(): Firestore {
  const db = getFirestore(getAdminApp());
  if (!g[CONFIGURED]) {
    g[CONFIGURED] = true;
    try {
      db.settings({ ignoreUndefinedProperties: true });
    } catch {
      /* already configured by another bundle in this process */
    }
  }
  return db;
}

export function adminAuth(): Auth {
  return getAuth(getAdminApp());
}

export function adminStorage(): Storage {
  return getStorage(getAdminApp());
}
