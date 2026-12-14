#!/usr/bin/env node
/**
 * Controlled setup for the FIRST Super Admin (there is no public sign-up).
 *
 *   node --env-file=.env.local scripts/create-admin.mjs --email owner@herbalmaza.com
 *
 * Options:
 *   --email <address>   required
 *   --role <role>       super_admin (default) | admin | manager | analyst
 *   --password <pw>     optional, min 12 chars. If omitted, a random password is
 *                       set and a one-time password-setup link is printed.
 *
 * Needs FIREBASE_ADMIN_PROJECT_ID, FIREBASE_ADMIN_CLIENT_EMAIL and
 * FIREBASE_ADMIN_PRIVATE_KEY (or the Auth/Firestore emulators).
 */
import { randomBytes } from "node:crypto";
import { parseArgs } from "node:util";
import { cert, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { FieldValue, getFirestore } from "firebase-admin/firestore";

const ROLES = ["super_admin", "admin", "manager", "analyst"];
const { values } = parseArgs({
  options: { email: { type: "string" }, role: { type: "string", default: "super_admin" }, password: { type: "string" } },
});

function die(msg) {
  console.error(`\n✖ ${msg}\n`);
  process.exit(1);
}

const email = values.email?.trim().toLowerCase();
if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) die("Pass a valid --email");
if (!ROLES.includes(values.role)) die(`--role must be one of ${ROLES.join(", ")}`);
if (values.password && values.password.length < 12) die("--password must be at least 12 characters");

const emulator = !!process.env.FIREBASE_AUTH_EMULATOR_HOST;
const projectId = process.env.FIREBASE_ADMIN_PROJECT_ID || process.env.GCLOUD_PROJECT;
if (emulator) {
  initializeApp({ projectId: projectId || "demo-herbalmaza" });
} else {
  const clientEmail = process.env.FIREBASE_ADMIN_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_ADMIN_PRIVATE_KEY?.replace(/\\n/g, "\n");
  if (!projectId || !clientEmail || !privateKey) die("Set FIREBASE_ADMIN_PROJECT_ID, FIREBASE_ADMIN_CLIENT_EMAIL and FIREBASE_ADMIN_PRIVATE_KEY (see docs/ENVIRONMENT_VARIABLES.md)");
  initializeApp({ credential: cert({ projectId, clientEmail, privateKey }), projectId });
}

const auth = getAuth();
const db = getFirestore();
const password = values.password || randomBytes(24).toString("base64url");

let user;
try {
  user = await auth.getUserByEmail(email);
  if (values.password) await auth.updateUser(user.uid, { password });
  console.log(`• Found existing Firebase Auth user ${email}`);
} catch {
  user = await auth.createUser({ email, password, emailVerified: false });
  console.log(`• Created Firebase Auth user ${email}`);
}

await db.collection("admin_users").doc(user.uid).set(
  { uid: user.uid, email, role: values.role, isActive: true, createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp(), createdBy: "setup-script" },
  { merge: true },
);
console.log(`• Granted ${values.role} access in admin_users/${user.uid}`);

if (!values.password) {
  const appUrl = process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL;
  const link = await auth.generatePasswordResetLink(email, appUrl ? { url: `${appUrl.replace(/\/$/, "")}/admin/login` } : undefined);
  console.log(`\nOpen this one-time link to choose the password, then sign in at /admin/login:\n\n${link}\n`);
} else {
  console.log("\nPassword set. Sign in at /admin/login.\n");
}
process.exit(0);
