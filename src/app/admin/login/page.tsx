"use client";

import { useState, type FormEvent } from "react";
import { sendPasswordResetEmail, signInWithEmailAndPassword, signOut } from "firebase/auth";
import { Button, Field, Input } from "@/components/ui";
import { clientAuth } from "@/lib/firebase/client";
import { api } from "@/lib/utils/api-client";

function friendly(code: string | undefined, fallback: string): string {
  switch (code) {
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
    case "auth/invalid-email":
      return "Email or password is incorrect.";
    case "auth/too-many-requests":
      return "Too many attempts. Please wait a few minutes and try again.";
    case "auth/user-disabled":
      return "This account has been disabled.";
    case "auth/network-request-failed":
      return "Network problem. Check your connection and try again.";
    default:
      return fallback;
  }
}

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"login" | "reset">("login");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function onLogin(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const auth = await clientAuth();
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      const idToken = await cred.user.getIdToken(true);
      await api("/api/auth/session", { method: "POST", json: { idToken } });
      await signOut(auth); // the HttpOnly server cookie is now the session
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- full reload so the server re-reads the session cookie
      window.location.href = "/admin/dashboard";
    } catch (err) {
      const code = (err as { code?: string }).code;
      setError(friendly(code, (err as Error).message || "Sign-in failed."));
      setBusy(false);
    }
  }

  async function onReset(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const auth = await clientAuth();
      await sendPasswordResetEmail(auth, email.trim(), { url: `${window.location.origin}/admin/login` });
    } catch {
      /* same message either way, so account existence is not revealed */
    }
    setNotice("If this email has dashboard access, a password reset link has been sent.");
    setBusy(false);
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-forest px-4">
      <div className="w-full max-w-sm rounded-3xl bg-white p-8 shadow-2xl">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">Dr. Yunus Malik</p>
        <h1 className="mt-1 font-display text-2xl font-semibold text-forest">Herbal Maza Admin</h1>
        <p className="mt-1 text-sm text-muted">{mode === "login" ? "Sign in to manage numbers and campaigns." : "Reset your password."}</p>

        <form onSubmit={mode === "login" ? onLogin : onReset} className="mt-6 space-y-4">
          <Field label="Email" htmlFor="email">
            <Input id="email" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          {mode === "login" && (
            <Field label="Password" htmlFor="password">
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </Field>
          )}
          {error && (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
              {error}
            </p>
          )}
          {notice && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{notice}</p>}
          <Button type="submit" loading={busy} className="w-full py-2.5">
            {mode === "login" ? "Sign in" : "Send reset link"}
          </Button>
        </form>
        <button
          type="button"
          className="mt-4 w-full text-center text-sm text-primary hover:underline"
          onClick={() => {
            setMode(mode === "login" ? "reset" : "login");
            setError(null);
            setNotice(null);
          }}
        >
          {mode === "login" ? "Forgot password?" : "Back to sign in"}
        </button>
      </div>
    </main>
  );
}
