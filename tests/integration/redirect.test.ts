import { beforeEach, describe, expect, it } from "vitest";
import { FieldValue } from "firebase-admin/firestore";
import * as redirectRoute from "@/app/api/public/whatsapp-redirect/route";
import { adminDb } from "@/lib/firebase/admin";
import { COL } from "@/lib/firestore/collections";
import { req, resetAll, setDefaultNumber } from "./helpers";

const db = () => adminDb();
async function number(id: string, phoneNumber: string, isActive = true, defaultMessage = "") {
  await db().collection(COL.numbers).doc(id).set({ label: id, phoneNumber, countryCode: "IN", isActive, defaultMessage, createdAt: FieldValue.serverTimestamp() });
}
async function campaign(id: string, data: Record<string, unknown>) {
  await db().collection(COL.campaigns).doc(id).set({ name: id, slug: id, isActive: true, fallbackPolicy: "inherit", createdAt: FieldValue.serverTimestamp(), ...data });
  await db().collection(COL.campaignSlugs).doc(id).set({ campaignId: id });
}
const go = async (qs: string, ua?: string) => {
  const res = await redirectRoute.GET(req(`/api/public/whatsapp-redirect${qs}`, ua ? { headers: { "user-agent": ua } } : {}));
  return { status: res.status, location: res.headers.get("location") ?? "", cache: res.headers.get("cache-control") };
};

beforeEach(async () => {
  await resetAll();
  await number("a", "919876543210", true, "Hi from A");
  await number("b", "919999999999");
  await number("off", "917777777777", false);
  await number("d", "918888888888");
  await setDefaultNumber("d");
});

describe("redirect scenarios (tests 16–25)", () => {
  it("16: valid campaign with active number → 302 to wa.me, never cached", async () => {
    await campaign("campaign01", { assignedNumberId: "a" });
    const r = await go("?campaign=campaign01");
    expect(r.status).toBe(302);
    expect(r.location).toBe("https://wa.me/919876543210?text=Hi%20from%20A");
    expect(r.cache).toContain("no-store");
  });

  it("17: missing campaign → default number", async () => {
    expect((await go("")).location).toContain("wa.me/918888888888");
  });

  it("18: invalid campaign → default number", async () => {
    expect((await go("?campaign=doesnotexist")).location).toContain("wa.me/918888888888");
    expect((await go("?campaign=%3Cscript%3E")).location).toContain("wa.me/918888888888");
  });

  it("19: disabled campaign → inactive page, or its explicit fallback", async () => {
    await campaign("ended", { assignedNumberId: "a", isActive: false, fallbackPolicy: "none" });
    expect((await go("?campaign=ended")).location).toBe("http://localhost:3000/unavailable?reason=inactive&campaign=ended");
    await campaign("ended2", { assignedNumberId: "a", isActive: false, fallbackPolicy: "specific_number", fallbackNumberId: "b" });
    expect((await go("?campaign=ended2")).location).toContain("wa.me/919999999999");
  });

  it("20: disabled assigned number is never used", async () => {
    await campaign("c1", { assignedNumberId: "off", fallbackPolicy: "default_number" });
    const r = await go("?campaign=c1");
    expect(r.location).toContain("wa.me/918888888888");
    expect(r.location).not.toContain("917777777777");
    await campaign("c2", { assignedNumberId: "off", fallbackPolicy: "none" });
    expect((await go("?campaign=c2")).location).toBe("http://localhost:3000/unavailable?reason=unavailable&campaign=c2");
  });

  it("21: missing (deleted) assigned number → only an explicit safe fallback", async () => {
    await campaign("c1", { assignedNumberId: "ghost", fallbackPolicy: "specific_number", fallbackNumberId: "b" });
    expect((await go("?campaign=c1")).location).toContain("wa.me/919999999999");
    await campaign("c2", { assignedNumberId: "ghost", fallbackPolicy: "none" });
    expect((await go("?campaign=c2")).location).toContain("/unavailable?reason=unavailable");
  });

  it("22: missing default number → friendly unavailable page", async () => {
    await setDefaultNumber(null);
    expect((await go("")).location).toBe("http://localhost:3000/unavailable?reason=unavailable");
  });

  it("23: invalid destination digits stored in Firestore are refused", async () => {
    await number("broken", "12345");
    await campaign("c1", { assignedNumberId: "broken", fallbackPolicy: "none" });
    expect((await go("?campaign=c1")).location).toContain("/unavailable");
  });

  it("24: pre-filled message encoding", async () => {
    await campaign("c1", { assignedNumberId: "a", whatsappMessage: "Namaste 🙏 & hello? #shilajit" });
    const loc = (await go("?campaign=c1")).location;
    expect(loc).toBe(`https://wa.me/919876543210?text=${encodeURIComponent("Namaste 🙏 & hello? #shilajit")}`);
  });

  it("25: mobile browsers (iOS Safari, Android, FB in-app) get the same plain 302", async () => {
    await campaign("c1", { assignedNumberId: "a" });
    for (const ua of [
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 Version/17.5 Mobile/15E148 Safari/604.1",
      "Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 Chrome/126.0 Mobile Safari/537.36",
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) Mobile/15E148 [FBAN/FBIOS;FBAV/470.0]",
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/126.0 Safari/537.36",
    ]) {
      const r = await go("?campaign=c1", ua);
      expect(r.status).toBe(302);
      expect(r.location).toMatch(/^https:\/\/wa\.me\/919876543210/);
    }
  });

  it("29: arbitrary number injection in the query string is ignored", async () => {
    await campaign("c1", { assignedNumberId: "a" });
    const r = await go("?campaign=c1&phone=910000000001&to=910000000001&number=910000000001&wa=910000000001");
    expect(r.location).toContain("wa.me/919876543210");
    expect(r.location).not.toContain("910000000001");
    const r2 = await go("?campaign=https://wa.me/910000000001");
    expect(r2.location).not.toContain("910000000001");
  });
});
