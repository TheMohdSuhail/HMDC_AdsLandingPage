"use client";

import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { connectAuthEmulator, getAuth, inMemoryPersistence, setPersistence, type Auth } from "firebase/auth";

/**
 * Firebase client SDK — used only for admin sign-in and password reset.
 * The browser never reads or writes Firestore directly; all data goes through
 * the server APIs. These NEXT_PUBLIC_ values are public identifiers, not secrets.
 */
const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

let authInstance: Auth | null = null;

export function clientApp(): FirebaseApp {
  return getApps().length ? getApp() : initializeApp(config);
}

export async function clientAuth(): Promise<Auth> {
  if (authInstance) return authInstance;
  const auth = getAuth(clientApp());
  // The server session cookie is the real session; keep no token in browser storage.
  await setPersistence(auth, inMemoryPersistence);
  const emulator = process.env.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST;
  if (emulator) connectAuthEmulator(auth, `http://${emulator}`, { disableWarnings: true });
  authInstance = auth;
  return auth;
}
