import { beforeEach, describe, expect, it } from "vitest";
import { FieldValue } from "firebase-admin/firestore";
import * as trackRoute from "@/app/api/public/track/route";
import * as redirectRoute from "@/app/api/public/whatsapp-redirect/route";
import * as analyticsRoute from "@/app/api/admin/analytics/route";
import * as exportRoute from "@/app/api/admin/export/route";
import * as overviewRoute from "@/app/api/admin/overview/route";
import { adminDb } from "@/lib/firebase/admin";
import { COL } from "@/lib/firestore/collections";
import { addDays, dayKey } from "@/lib/utils/dates";
import type { AnalyticsReport } from "@/services/tracking/reports";
import { body, req, resetAll, sessionFor, setDefaultNumber } from "./helpers";

let admin: string;
const today = dayKey();

async function seed() {
  const db = adminDb();
  await db.collection(COL.numbers).doc("numA").set({ label: "Line A", phoneNumber: "919876543210", isActive: true, createdAt: FieldValue.serverTimestamp() });
  await db.collection(COL.numbers).doc("numB").set({ label: "Line B", phoneNumber: "919999999999", isActive: true, createdAt: FieldValue.serverTimestamp() });
  await db.collection(COL.numbers).doc("numD").set({ label: "Default", phoneNumber: "918888888888", isActive: true, createdAt: FieldValue.serverTimestamp() });
  for (const [id, n] of [["dec", "numA"], ["meta", "numB"]] as const) {
    await db.collection(COL.campaigns).doc(id).set({ name: `Campaign ${id}`, slug: `${id}01`, isActive: true, assignedNumberId: n, fallbackPolicy: "inherit", createdAt: FieldValue.serverTimestamp() });
    await db.collection(COL.campaignSlugs).doc(`${id}01`).set({ campaignId: id });
  }
  await setDefaultNumber("numD");
}

const track = (eventType: "PageView" | "ViewContent", slug: string, sessionId: string, eventId = crypto.randomUUID(), extra: Record<string, unknown> = {}, ua?: string) =>
  trackRoute.POST(req("/api/public/track", { method: "POST", json: { eventId, eventType, campaignSlug: slug, sessionId, ...extra }, headers: ua ? { "user-agent": ua } : undefined }));
const click = (slug: string, sid: string, extra = "") => redirectRoute.GET(req(`/api/public/whatsapp-redirect?campaign=${slug}&sid=${sid}&cid=${crypto.randomUUID()}${extra}`));
const report = async (qs: string) => (await body<AnalyticsReport>(await analyticsRoute.GET(req(`/api/admin/analytics?${qs}`, { cookie: admin })))).data;

beforeEach(async () => {
  await resetAll();
  admin = (await sessionFor("analyst")).cookie;
  await seed();
});

describe("analytics (tests 33–41)", () => {
  it("33–35 & 37–38: PageView, ViewContent and WhatsApp clicks are attributed to campaign and number", async () => {
    await track("PageView", "dec01", "session-aaaa1", undefined, { attribution: { utmSource: "facebook", utmCampaign: "winter", fbclid: "fb.1" } });
    await track("ViewContent", "dec01", "session-aaaa1");
    await track("PageView", "meta01", "session-bbbb1", undefined, { attribution: { utmSource: "ig" } });
    await click("dec01", "session-aaaa1", "&utm_source=facebook");
    await click("dec01", "session-aaaa1");
    await click("meta01", "session-bbbb1");

    const r = await report(`from=${today}&to=${today}`);
    expect(r.totals).toMatchObject({ pageViews: 2, viewContents: 1, whatsappClicks: 3 });
    expect(r.totals.ctaConversionRate).toBe(150);
    const dec = r.byCampaign.find((c) => c.campaignId === "dec")!;
    expect(dec).toMatchObject({ name: "Campaign dec", slug: "dec01", pageViews: 1, whatsappClicks: 2 });
    expect(r.byNumber.find((n) => n.numberId === "numA")).toMatchObject({ label: "Line A", whatsappClicks: 2 });
    expect(r.byNumber.find((n) => n.numberId === "numB")).toMatchObject({ whatsappClicks: 1, pageViews: 1 });
    expect(Object.fromEntries(r.sources.map((s) => [s.source, s.pageViews]))).toEqual({ facebook: 1, instagram: 1 });

    const raw = await adminDb().collection(COL.analytics).where("eventType", "==", "PageView").where("campaignId", "==", "dec").get();
    expect(raw.docs[0]!.data()).toMatchObject({ numberId: "numA", campaignSlug: "dec01", utmSource: "facebook", utmCampaign: "winter", fbclid: "fb.1", deviceType: "mobile" });
  });

  it("36: duplicate events are not double counted, and bots are ignored", async () => {
    const id = crypto.randomUUID();
    const first = await track("PageView", "dec01", "session-dup01", id);
    const again = await track("PageView", "dec01", "session-dup01", id);
    expect(first.status).toBe(201);
    expect((await body<{ recorded: boolean; reason: string }>(again)).data).toEqual({ recorded: false, reason: "duplicate" });
    await track("PageView", "dec01", "session-bot01", undefined, {}, "facebookexternalhit/1.1");
    const r = await report(`from=${today}&to=${today}`);
    expect(r.totals.pageViews).toBe(1);
  });

  it("39: unique visitors are estimated per session per campaign per day", async () => {
    for (let i = 0; i < 3; i++) await track("PageView", "dec01", "session-same1");
    await track("PageView", "dec01", "session-other");
    const r = await report(`from=${today}&to=${today}`);
    expect(r.totals.pageViews).toBe(4);
    expect(r.totals.uniqueVisitors).toBe(2);
  });

  it("40: date filtering and campaign/number filters", async () => {
    await track("PageView", "dec01", "session-today");
    const old = addDays(today, -10);
    await adminDb().collection(COL.analyticsDaily).doc(`${old}_dec_numA_s0`).set({ date: old, campaignId: "dec", numberId: "numA", pageViews: 7, whatsappClicks: 3 });
    expect((await report(`from=${today}&to=${today}`)).totals.pageViews).toBe(1);
    expect((await report(`from=${old}&to=${old}`)).totals.pageViews).toBe(7);
    const wide = await report(`from=${addDays(today, -29)}&to=${today}`);
    expect(wide.totals.pageViews).toBe(8);
    expect(wide.daily).toHaveLength(30);
    expect((await report(`from=${old}&to=${today}&campaignId=meta`)).totals.pageViews).toBe(0);
    expect((await report(`from=${old}&to=${today}&numberId=numA`)).totals.whatsappClicks).toBe(3);
    const bad = await analyticsRoute.GET(req(`/api/admin/analytics?from=${today}&to=${old}`, { cookie: admin }));
    expect(bad.status).toBe(400);
  });

  it("41: CSV exports are well-formed and formula-safe", async () => {
    await adminDb().collection(COL.campaigns).doc("dec").update({ name: "=HYPERLINK(\"http://evil\",\"x\")" });
    await track("PageView", "dec01", "session-csv01");
    await click("dec01", "session-csv01");
    for (const type of ["campaign", "number", "daily", "overall"]) {
      const res = await exportRoute.GET(req(`/api/admin/export?type=${type}&from=${today}&to=${today}`, { cookie: admin }));
      expect(res.status).toBe(200);
      expect(res.headers.get("content-type")).toContain("text/csv");
      expect(res.headers.get("content-disposition")).toContain(`herbalmaza-${type}-${today}`);
      const bytes = new Uint8Array(await res.arrayBuffer());
      expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]); // UTF-8 BOM so Excel reads Hindi/Urdu correctly
      const csv = new TextDecoder().decode(bytes);
      if (type === "campaign") {
        expect(csv).toContain(`"'=HYPERLINK(""http://evil"",""x"")"`);
        expect(csv).toMatch(/dec01,dec,1,1,0,1,0,100/);
      }
    }
  });

  it("overview combines live counts with the report", async () => {
    const o = await body<{ counts: Record<string, number> }>(await overviewRoute.GET(req(`/api/admin/overview?from=${today}&to=${today}`, { cookie: admin })));
    expect(o.data.counts).toMatchObject({ totalNumbers: 3, activeNumbers: 3, inactiveNumbers: 0, totalCampaigns: 2, activeCampaigns: 2 });
  });
});
