import { beforeAll, describe, expect, it } from "vitest";
import * as numbersRoute from "@/app/api/admin/numbers/route";
import * as campaignsRoute from "@/app/api/admin/campaigns/route";
import * as campaignRoute from "@/app/api/admin/campaigns/[id]/route";
import * as settingsRoute from "@/app/api/admin/settings/route";
import * as redirectRoute from "@/app/api/public/whatsapp-redirect/route";
import * as analyticsRoute from "@/app/api/admin/analytics/route";
import { dayKey } from "@/lib/utils/dates";
import type { AnalyticsReport } from "@/services/tracking/reports";
import type { Campaign, WhatsAppNumber } from "@/types";
import { body, ctx, req, resetAll, sessionFor } from "./helpers";

let admin: string;
const numbers: WhatsAppNumber[] = [];
const campaigns: Campaign[] = [];
const phone = (i: number) => `9198765${String(43200 + i).padStart(5, "0")}`;

beforeAll(async () => {
  await resetAll();
  admin = (await sessionFor("super_admin")).cookie;
});

describe("integration at real scale (tests 42–46)", () => {
  it("42: adds 35 different WhatsApp numbers", async () => {
    for (let i = 1; i <= 35; i++) {
      const r = await body<WhatsAppNumber>(await numbersRoute.POST(req("/api/admin/numbers", { method: "POST", cookie: admin, json: { label: `Executive ${i}`, phoneNumber: `+${phone(i)}`, countryCode: "IN" } })));
      expect(r.status, `number ${i}`).toBe(201);
      numbers.push(r.data);
    }
    await settingsRoute.PATCH(req("/api/admin/settings", { method: "PATCH", cookie: admin, json: { defaultNumberId: numbers[0]!.id } }));
    const list = await body<unknown[]>(await numbersRoute.GET(req("/api/admin/numbers", { cookie: admin })));
    expect(list.data).toHaveLength(35);
  });

  it("43: assigns 35 different campaigns to 35 different numbers, each URL resolving correctly", async () => {
    for (let i = 1; i <= 35; i++) {
      const r = await body<{ campaign: Campaign }>(
        await campaignsRoute.POST(req("/api/admin/campaigns", { method: "POST", cookie: admin, json: { name: `Meta Ad ${i}`, slug: `meta${String(i).padStart(2, "0")}`, assignedNumberId: numbers[i - 1]!.id } })),
      );
      expect(r.status, `campaign ${i}`).toBe(201);
      campaigns.push(r.data.campaign);
    }
    for (let i = 1; i <= 35; i++) {
      const res = await redirectRoute.GET(req(`/api/public/whatsapp-redirect?campaign=meta${String(i).padStart(2, "0")}&sid=scale-session-${i}`));
      expect(res.headers.get("location"), `meta${i}`).toContain(`wa.me/${phone(i)}`);
    }
  });

  it("44 & 45: changing one assignment moves the existing URL to the new number, leaving the others alone", async () => {
    const target = campaigns[9]!; // meta10
    const res = await campaignRoute.PATCH(req(`/api/admin/campaigns/${target.id}`, { method: "PATCH", cookie: admin, json: { assignedNumberId: numbers[34]!.id } }), ctx("id", target.id));
    expect(res.status).toBe(200);
    const after = await redirectRoute.GET(req(`/api/public/whatsapp-redirect?campaign=meta10&sid=scale-session-x`));
    expect(after.headers.get("location")).toContain(`wa.me/${phone(35)}`);
    const neighbour = await redirectRoute.GET(req(`/api/public/whatsapp-redirect?campaign=meta11&sid=scale-session-y`));
    expect(neighbour.headers.get("location")).toContain(`wa.me/${phone(11)}`);
  });

  it("46: analytics show the correct campaign and number for every click, including after reassignment", async () => {
    const today = dayKey();
    const r = (await body<AnalyticsReport>(await analyticsRoute.GET(req(`/api/admin/analytics?from=${today}&to=${today}`, { cookie: admin })))).data;
    expect(r.totals.whatsappClicks).toBe(37);
    const meta10 = r.byCampaign.find((c) => c.slug === "meta10")!;
    expect(meta10.whatsappClicks).toBe(2);
    // Before the change meta10's click went to number 10; after it, to number 35.
    expect(r.byNumber.find((n) => n.numberId === numbers[9]!.id)!.whatsappClicks).toBe(1);
    expect(r.byNumber.find((n) => n.numberId === numbers[34]!.id)!.whatsappClicks).toBe(2);
    for (let i = 1; i <= 35; i++) {
      if (i === 10) continue;
      const c = r.byCampaign.find((x) => x.slug === `meta${String(i).padStart(2, "0")}`)!;
      expect(c.whatsappClicks, `meta${i}`).toBeGreaterThanOrEqual(1);
    }
  });
});
