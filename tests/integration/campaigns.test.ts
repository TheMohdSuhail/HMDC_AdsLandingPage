import { beforeEach, describe, expect, it } from "vitest";
import * as campaignsRoute from "@/app/api/admin/campaigns/route";
import * as campaignRoute from "@/app/api/admin/campaigns/[id]/route";
import * as numbersRoute from "@/app/api/admin/numbers/route";
import * as redirectRoute from "@/app/api/public/whatsapp-redirect/route";
import type { Campaign, WhatsAppNumber } from "@/types";
import { body, ctx, req, resetAll, sessionFor, setDefaultNumber } from "./helpers";

let admin: string;
const num = async (label: string, phone: string) =>
  (await body<WhatsAppNumber>(await numbersRoute.POST(req("/api/admin/numbers", { method: "POST", cookie: admin, json: { label, phoneNumber: phone } })))).data;
const create = async (json: Record<string, unknown>) => body<{ campaign: Campaign; warnings: { code: string }[] }>(await campaignsRoute.POST(req("/api/admin/campaigns", { method: "POST", cookie: admin, json })));
const go = async (slug: string) => (await redirectRoute.GET(req(`/api/public/whatsapp-redirect?campaign=${slug}`))).headers.get("location");

beforeEach(async () => {
  await resetAll();
  admin = (await sessionFor("admin")).cookie;
});

describe("campaign management (tests 9–15)", () => {
  it("9 & 12: creates multiple campaigns with different numbers", async () => {
    const a = await num("A", "+919876543210");
    const b = await num("B", "+919999999999");
    const c1 = await create({ name: "Campaign A", slug: "campaign01", assignedNumberId: a.id, heading: "Welcome to Herbal Maza." });
    const c2 = await create({ name: "Campaign B", slug: "herbal01", assignedNumberId: b.id });
    expect(c1.status).toBe(201);
    expect(c2.status).toBe(201);
    expect(c1.data.campaign.assignedNumberId).toBe(a.id);
    expect(c2.data.campaign.assignedNumberId).toBe(b.id);
    expect(await go("campaign01")).toContain("wa.me/919876543210");
    expect(await go("herbal01")).toContain("wa.me/919999999999");
  });

  it("10 & 11: slugs are normalised and must be unique (also on rename)", async () => {
    const r = await create({ name: "X", slug: "December01" });
    expect(r.data.campaign.slug).toBe("december01");
    expect(r.data.warnings.map((w) => w.code)).toContain("NO_NUMBER_ASSIGNED");
    const dup = await create({ name: "Y", slug: "december01" });
    expect(dup.status).toBe(409);
    expect(dup.error?.code).toBe("DUPLICATE_SLUG");
    const other = await create({ name: "Z", slug: "meta01" });
    const rename = await campaignRoute.PATCH(req(`/api/admin/campaigns/${other.data.campaign.id}`, { method: "PATCH", cookie: admin, json: { slug: "december01" } }), ctx("id", other.data.campaign.id));
    expect(rename.status).toBe(409);
    // Renaming frees the old slug.
    await campaignRoute.PATCH(req(`/api/admin/campaigns/${r.data.campaign.id}`, { method: "PATCH", cookie: admin, json: { slug: "december02" } }), ctx("id", r.data.campaign.id));
    expect((await create({ name: "W", slug: "december01" })).status).toBe(201);
  });

  it("13 & 14: reassigning a campaign changes the destination of the SAME URL immediately", async () => {
    const a = await num("A", "+919876543210");
    const b = await num("B", "+919999999999");
    const { data } = await create({ name: "Dec", slug: "december01", assignedNumberId: a.id });
    expect(await go("december01")).toBe("https://wa.me/919876543210?text=Hello%2C%20I%20would%20like%20to%20know%20more%20about%20Herbal%20Maza%20products.");
    const patch = await campaignRoute.PATCH(req(`/api/admin/campaigns/${data.campaign.id}`, { method: "PATCH", cookie: admin, json: { assignedNumberId: b.id } }), ctx("id", data.campaign.id));
    expect(patch.status).toBe(200);
    expect(await go("december01")).toContain("wa.me/919999999999");
  });

  it("15: activates and deactivates campaigns", async () => {
    const a = await num("A", "+919876543210");
    const d = await num("D", "+918888888888");
    await setDefaultNumber(d.id);
    const { data } = await create({ name: "Dec", slug: "december01", assignedNumberId: a.id, fallbackPolicy: "none" });
    await campaignRoute.PATCH(req(`/api/admin/campaigns/${data.campaign.id}`, { method: "PATCH", cookie: admin, json: { isActive: false } }), ctx("id", data.campaign.id));
    expect(await go("december01")).toBe("http://localhost:3000/unavailable?reason=inactive&campaign=december01");
    await campaignRoute.PATCH(req(`/api/admin/campaigns/${data.campaign.id}`, { method: "PATCH", cookie: admin, json: { isActive: true } }), ctx("id", data.campaign.id));
    expect(await go("december01")).toContain("wa.me/919876543210");
  });

  it("refuses unknown number ids and deletes campaigns with their slug", async () => {
    expect((await create({ name: "X", slug: "x1", assignedNumberId: "doesnotexist" })).status).toBe(400);
    const { data } = await create({ name: "X", slug: "x1" });
    const del = await campaignRoute.DELETE(req(`/api/admin/campaigns/${data.campaign.id}`, { method: "DELETE", cookie: admin }), ctx("id", data.campaign.id));
    expect(del.status).toBe(200);
    expect((await create({ name: "X again", slug: "x1" })).status).toBe(201);
  });
});
