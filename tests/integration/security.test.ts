import { readFileSync } from "node:fs";
import { NextRequest } from "next/server";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { assertFails, initializeTestEnvironment, type RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { doc, getDoc, setDoc, updateDoc } from "firebase/firestore";
import * as numbersRoute from "@/app/api/admin/numbers/route";
import * as numberRoute from "@/app/api/admin/numbers/[id]/route";
import * as campaignsRoute from "@/app/api/admin/campaigns/route";
import * as settingsRoute from "@/app/api/admin/settings/route";
import * as usersRoute from "@/app/api/admin/admin-users/route";
import * as exportRoute from "@/app/api/admin/export/route";
import * as publicCampaign from "@/app/api/public/campaign/route";
import * as trackRoute from "@/app/api/public/track/route";
import * as sessionRoute from "@/app/api/auth/session/route";
import { adminAuth } from "@/lib/firebase/admin";
import { body, ctx, PROJECT, req, resetAll, sessionFor, setDefaultNumber } from "./helpers";

beforeEach(resetAll);

describe("authentication & authorisation (tests 26–27)", () => {
  it("26/27: every admin API rejects requests without a valid session", async () => {
    const calls: [string, () => Promise<Response>][] = [
      ["GET numbers", () => numbersRoute.GET(req("/api/admin/numbers"))],
      ["POST numbers", () => numbersRoute.POST(req("/api/admin/numbers", { method: "POST", json: { label: "x", phoneNumber: "+919876543210" } }))],
      ["PATCH number", () => numberRoute.PATCH(req("/api/admin/numbers/x", { method: "PATCH", json: { isActive: false } }), ctx("id", "x"))],
      ["DELETE number", () => numberRoute.DELETE(req("/api/admin/numbers/x", { method: "DELETE" }), ctx("id", "x"))],
      ["POST campaigns", () => campaignsRoute.POST(req("/api/admin/campaigns", { method: "POST", json: { name: "x", slug: "x" } }))],
      ["PATCH settings", () => settingsRoute.PATCH(req("/api/admin/settings", { method: "PATCH", json: { defaultNumberId: "x" } }))],
      ["GET export", () => exportRoute.GET(req("/api/admin/export?type=overall&from=2026-01-01&to=2026-01-02"))],
      ["GET with forged cookie", () => numbersRoute.GET(req("/api/admin/numbers", { cookie: "__session=eyJhbGciOiJub25lIn0.eyJ1aWQiOiJ4In0." }))],
    ];
    for (const [name, call] of calls) {
      const res = await call();
      expect(res.status, name).toBe(401);
    }
  });

  it("enforces roles server-side (analyst cannot change numbers, manager cannot change settings or admins)", async () => {
    const analyst = (await sessionFor("analyst")).cookie;
    const manager = (await sessionFor("manager")).cookie;
    expect((await numbersRoute.GET(req("/api/admin/numbers", { cookie: analyst }))).status).toBe(200);
    expect((await numbersRoute.POST(req("/api/admin/numbers", { method: "POST", cookie: analyst, json: { label: "x", phoneNumber: "+919876543210" } }))).status).toBe(403);
    expect((await settingsRoute.PATCH(req("/api/admin/settings", { method: "PATCH", cookie: manager, json: { pixelEnabled: true } }))).status).toBe(403);
    expect((await usersRoute.GET(req("/api/admin/admin-users", { cookie: manager }))).status).toBe(403);
    expect((await numberRoute.DELETE(req("/api/admin/numbers/x", { method: "DELETE", cookie: manager }), ctx("id", "x"))).status).toBe(403);
  });

  it("rejects deactivated admins and revoked sessions", async () => {
    const inactive = (await sessionFor("admin", { active: false })).cookie;
    expect((await numbersRoute.GET(req("/api/admin/numbers", { cookie: inactive }))).status).toBe(401);
    const s = await sessionFor("admin");
    expect((await numbersRoute.GET(req("/api/admin/numbers", { cookie: s.cookie }))).status).toBe(200);
    // Firebase compares revocation and sign-in times in whole seconds, so revoke in a later second.
    await new Promise((r) => setTimeout(r, 1100));
    await adminAuth().revokeRefreshTokens(s.uid);
    expect((await numbersRoute.GET(req("/api/admin/numbers", { cookie: s.cookie }))).status).toBe(401);
  });

  it("blocks cross-site state changes (CSRF origin check)", async () => {
    const admin = (await sessionFor("admin")).cookie;
    const evil = await numbersRoute.POST(req("/api/admin/numbers", { method: "POST", cookie: admin, origin: "https://evil.example", json: { label: "x", phoneNumber: "+919876543210" } }));
    expect(evil.status).toBe(403);
    const none = await numbersRoute.POST(req("/api/admin/numbers", { method: "POST", cookie: admin, origin: null, json: { label: "x", phoneNumber: "+919876543210" } }));
    expect(none.status).toBe(403);
  });

  it("login only issues a session cookie to active admin_users", async () => {
    const s = await sessionFor("admin");
    const res = await sessionRoute.POST(req("/api/auth/session", { method: "POST", json: { idToken: s.idToken } }));
    expect(res.status).toBe(200);
    const setCookie = res.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain("__session=");
    expect(setCookie.toLowerCase()).toContain("httponly");
    expect(setCookie.toLowerCase()).toContain("samesite=strict");

    const stranger = await adminAuth().createUser({ email: "stranger@herbalmaza.test", password: "Test-Only-Pa55word!" });
    const tok = await fetch(`http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "stranger@herbalmaza.test", password: "Test-Only-Pa55word!", returnSecureToken: true }),
    }).then((r) => r.json() as Promise<{ idToken: string }>);
    expect(stranger.uid).toBeTruthy();
    expect((await sessionRoute.POST(req("/api/auth/session", { method: "POST", json: { idToken: tok.idToken } }))).status).toBe(403);
    expect((await sessionRoute.POST(req("/api/auth/session", { method: "POST", json: { idToken: "garbage-token-value" } }))).status).toBe(401);
  });
});

describe("public API exposure (test 28)", () => {
  it("public campaign config never includes phone numbers, ids, notes or fallback details", async () => {
    const admin = (await sessionFor("admin")).cookie;
    const n = await body<{ id: string }>(await numbersRoute.POST(req("/api/admin/numbers", { method: "POST", cookie: admin, json: { label: "Secret", phoneNumber: "+919876543210", internalNotes: "VIP line", defaultMessage: "x" } })));
    await setDefaultNumber(n.data.id);
    await campaignsRoute.POST(req("/api/admin/campaigns", { method: "POST", cookie: admin, json: { name: "Dec", slug: "december01", assignedNumberId: n.data.id, heading: "Hi", whatsappMessage: "private text" } }));
    for (const qs of ["?slug=december01", "", "?slug=unknown"]) {
      const res = await publicCampaign.GET(req(`/api/public/campaign${qs}`));
      expect(res.status).toBe(200);
      const text = await res.text();
      for (const secret of ["919876543210", "9876543210", n.data.id, "VIP line", "private text", "assignedNumberId", "internalNotes", "fallback"]) {
        expect(text, `${qs} leaked ${secret}`).not.toContain(secret);
      }
    }
  });
});

describe("payload validation & rate limiting (tests 30–31)", () => {
  it("30: invalid payloads get 400 with no internal details", async () => {
    const admin = (await sessionFor("admin")).cookie;
    const cases = [
      numbersRoute.POST(req("/api/admin/numbers", { method: "POST", cookie: admin, json: { label: 1 } })),
      numbersRoute.POST(req("/api/admin/numbers", { method: "POST", cookie: admin, json: { label: "x", phoneNumber: "+919876543210", role: "super_admin" } })),
      campaignsRoute.POST(req("/api/admin/campaigns", { method: "POST", cookie: admin, json: { name: "x", slug: "../../etc" } })),
      settingsRoute.PATCH(req("/api/admin/settings", { method: "PATCH", cookie: admin, json: { siteConfiguration: { theme: { cta: "url(javascript:alert(1))" } } } })),
      trackRoute.POST(req("/api/public/track", { method: "POST", json: { eventType: "WhatsAppClick", eventId: crypto.randomUUID(), sessionId: "abcdefgh12" } })),
    ];
    for (const res of await Promise.all(cases)) {
      const b = await body(res);
      expect(res.status).toBe(400);
      expect(b.error?.code).toBe("VALIDATION_ERROR");
      expect(JSON.stringify(b)).not.toMatch(/stack|at Object|node_modules/);
    }
    const huge = await trackRoute.POST(req("/api/public/track", { method: "POST", json: { eventType: "PageView", eventId: crypto.randomUUID(), sessionId: "abcdefgh12", referrer: "x".repeat(20000) } }));
    expect(huge.status).toBe(413);
    const notJson = await numbersRoute.POST(
      new NextRequest("http://localhost:3000/api/admin/numbers", {
        method: "POST",
        headers: { cookie: admin, origin: "http://localhost:3000", "content-type": "application/json" },
        body: "{not json",
      }),
    );
    expect(notJson.status).toBe(400);
  });

  it("31: public endpoints are rate limited per client", async () => {
    const prev = process.env.RATE_LIMIT_TRACK_PER_MINUTE;
    process.env.RATE_LIMIT_TRACK_PER_MINUTE = "3";
    try {
      const statuses: number[] = [];
      for (let i = 0; i < 5; i++) {
        const res = await trackRoute.POST(req("/api/public/track", { method: "POST", ip: "198.51.100.9", json: { eventType: "PageView", eventId: crypto.randomUUID(), sessionId: "abcdefgh12" } }));
        statuses.push(res.status);
        if (res.status === 429) expect(res.headers.get("retry-after")).toBeTruthy();
      }
      expect(statuses.filter((s) => s === 429)).toHaveLength(2);
      const other = await trackRoute.POST(req("/api/public/track", { method: "POST", ip: "198.51.100.10", json: { eventType: "PageView", eventId: crypto.randomUUID(), sessionId: "abcdefgh12" } }));
      expect(other.status).not.toBe(429);
    } finally {
      process.env.RATE_LIMIT_TRACK_PER_MINUTE = prev;
    }
  });
});

describe("Firestore security rules (test 32)", () => {
  let env: RulesTestEnvironment;
  beforeAll(async () => {
    const [host, port] = process.env.FIRESTORE_EMULATOR_HOST!.split(":");
    env = await initializeTestEnvironment({
      projectId: PROJECT,
      firestore: { rules: readFileSync("firebase/firestore.rules", "utf8"), host: host!, port: Number(port) },
    });
  });
  afterAll(async () => env?.cleanup());

  it("32: browsers (signed in or not) cannot read or write any collection directly", async () => {
    const anon = env.unauthenticatedContext().firestore();
    const signedIn = env.authenticatedContext("some-admin-uid", { email: "a@herbalmaza.test" }).firestore();
    for (const db of [anon, signedIn]) {
      await assertFails(setDoc(doc(db, "whatsapp_numbers/x"), { phoneNumber: "910000000000", isActive: true }));
      await assertFails(updateDoc(doc(db, "campaigns/december01"), { assignedNumberId: "attacker" }));
      await assertFails(setDoc(doc(db, "settings/global"), { defaultNumberId: "attacker" }));
      await assertFails(setDoc(doc(db, "admin_users/me"), { role: "super_admin", isActive: true }));
      await assertFails(setDoc(doc(db, "analytics_daily/x"), { whatsappClicks: 999999 }));
      await assertFails(getDoc(doc(db, "whatsapp_numbers/x")));
    }
  });
});
