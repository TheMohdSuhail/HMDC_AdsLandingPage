import { beforeEach, describe, expect, it } from "vitest";
import * as numbersRoute from "@/app/api/admin/numbers/route";
import * as numberRoute from "@/app/api/admin/numbers/[id]/route";
import * as campaignsRoute from "@/app/api/admin/campaigns/route";
import * as settingsRoute from "@/app/api/admin/settings/route";
import { adminDb } from "@/lib/firebase/admin";
import { COL } from "@/lib/firestore/collections";
import type { WhatsAppNumber } from "@/types";
import { body, ctx, req, resetAll, sessionFor } from "./helpers";

let admin: string;
let manager: string;

async function addNumber(label: string, phone: string, extra: Record<string, unknown> = {}) {
  const res = await numbersRoute.POST(req("/api/admin/numbers", { method: "POST", cookie: admin, json: { label, phoneNumber: phone, countryCode: "IN", ...extra } }));
  return body<WhatsAppNumber>(res);
}

beforeEach(async () => {
  await resetAll();
  admin = (await sessionFor("admin")).cookie;
  manager = (await sessionFor("manager")).cookie;
});

describe("WhatsApp number management (tests 1–8)", () => {
  it("1: adds a number, normalised to international digits", async () => {
    const r = await addNumber("Sales A", "+91 98765 43210", { defaultMessage: "Hello" });
    expect(r.status).toBe(201);
    expect(r.data.phoneNumber).toBe("919876543210");
    expect(r.data.countryCode).toBe("IN");
    const doc = await adminDb().collection(COL.numbers).doc(r.data.id).get();
    expect(doc.get("phoneNumber")).toBe("919876543210");
    expect(doc.get("createdBy")).toBeTruthy();
  });

  it("rejects duplicates and invalid numbers", async () => {
    await addNumber("A", "+919876543210");
    expect((await addNumber("dup", "919876543210")).status).toBe(409);
    const bad = await addNumber("bad", "+91 12");
    expect(bad.status).toBe(400);
    expect(bad.error?.code).toBe("VALIDATION_ERROR");
  });

  it("2: edits a number", async () => {
    const { data } = await addNumber("A", "+919876543210");
    const res = await body<{ number: WhatsAppNumber }>(
      await numberRoute.PATCH(req(`/api/admin/numbers/${data.id}`, { method: "PATCH", cookie: manager, json: { label: "Renamed", phoneNumber: "+91 99999 99999" } }), ctx("id", data.id)),
    );
    expect(res.status).toBe(200);
    expect(res.data.number.label).toBe("Renamed");
    expect(res.data.number.phoneNumber).toBe("919999999999");
  });

  it("3: deletes an unassigned number", async () => {
    const { data } = await addNumber("A", "+919876543210");
    const res = await numberRoute.DELETE(req(`/api/admin/numbers/${data.id}`, { method: "DELETE", cookie: admin }), ctx("id", data.id));
    expect(res.status).toBe(200);
    expect((await adminDb().collection(COL.numbers).doc(data.id).get()).exists).toBe(false);
  });

  it("4: prevents unsafe deletion of an assigned number, then allows safe reassignment or explicit unassignment", async () => {
    const a = (await addNumber("A", "+919876543210")).data;
    const b = (await addNumber("B", "+919999999999")).data;
    const c = (await addNumber("C", "+918888888888")).data;
    await campaignsRoute.POST(req("/api/admin/campaigns", { method: "POST", cookie: admin, json: { name: "Dec", slug: "december01", assignedNumberId: a.id } }));
    await campaignsRoute.POST(req("/api/admin/campaigns", { method: "POST", cookie: admin, json: { name: "Meta", slug: "meta01", assignedNumberId: c.id } }));

    const blocked = await body(await numberRoute.DELETE(req(`/api/admin/numbers/${a.id}`, { method: "DELETE", cookie: admin }), ctx("id", a.id)));
    expect(blocked.status).toBe(409);
    expect(blocked.error?.code).toBe("NUMBER_IN_USE");
    expect(JSON.stringify(blocked.error?.details)).toContain("december01");
    expect((await adminDb().collection(COL.numbers).doc(a.id).get()).exists).toBe(true);

    const moved = await numberRoute.DELETE(req(`/api/admin/numbers/${a.id}?reassignTo=${b.id}`, { method: "DELETE", cookie: admin }), ctx("id", a.id));
    expect(moved.status).toBe(200);
    const dec = await adminDb().collection(COL.campaigns).where("slug", "==", "december01").get();
    expect(dec.docs[0]!.get("assignedNumberId")).toBe(b.id);

    const forced = await numberRoute.DELETE(req(`/api/admin/numbers/${c.id}?force=true`, { method: "DELETE", cookie: admin }), ctx("id", c.id));
    expect(forced.status).toBe(200);
    const meta = await adminDb().collection(COL.campaigns).where("slug", "==", "meta01").get();
    expect(meta.docs[0]!.get("assignedNumberId")).toBeNull(); // explicitly unassigned, never pointing at a deleted id
  });

  it("protects the default number from deletion until a replacement is chosen", async () => {
    const a = (await addNumber("A", "+919876543210")).data;
    const b = (await addNumber("B", "+919999999999")).data;
    await settingsRoute.PATCH(req("/api/admin/settings", { method: "PATCH", cookie: admin, json: { defaultNumberId: a.id } }));
    const blocked = await body(await numberRoute.DELETE(req(`/api/admin/numbers/${a.id}?force=true`, { method: "DELETE", cookie: admin }), ctx("id", a.id)));
    expect(blocked.error?.code).toBe("DEFAULT_NUMBER");
    await numberRoute.DELETE(req(`/api/admin/numbers/${a.id}?reassignTo=${b.id}`, { method: "DELETE", cookie: admin }), ctx("id", a.id));
    const s = await body<{ defaultNumberId: string }>(await settingsRoute.GET(req("/api/admin/settings", { cookie: admin })));
    expect(s.data.defaultNumberId).toBe(b.id);
  });

  it("5 & 6: activates and deactivates, warning about affected active campaigns", async () => {
    const a = (await addNumber("A", "+919876543210")).data;
    await campaignsRoute.POST(req("/api/admin/campaigns", { method: "POST", cookie: admin, json: { name: "Dec", slug: "december01", assignedNumberId: a.id } }));
    const off = await body<{ number: WhatsAppNumber; warnings: { code: string }[] }>(
      await numberRoute.PATCH(req(`/api/admin/numbers/${a.id}`, { method: "PATCH", cookie: admin, json: { isActive: false } }), ctx("id", a.id)),
    );
    expect(off.data.number.isActive).toBe(false);
    expect(off.data.warnings.map((w) => w.code)).toContain("ACTIVE_CAMPAIGNS_AFFECTED");
    const on = await body<{ number: WhatsAppNumber }>(
      await numberRoute.PATCH(req(`/api/admin/numbers/${a.id}`, { method: "PATCH", cookie: admin, json: { isActive: true } }), ctx("id", a.id)),
    );
    expect(on.data.number.isActive).toBe(true);
  });

  it("8: configures the default number, refusing inactive or unknown numbers", async () => {
    const a = (await addNumber("A", "+919876543210")).data;
    const off = (await addNumber("Off", "+919999999999", { isActive: false })).data;
    const ok = await settingsRoute.PATCH(req("/api/admin/settings", { method: "PATCH", cookie: admin, json: { defaultNumberId: a.id } }));
    expect(ok.status).toBe(200);
    expect((await settingsRoute.PATCH(req("/api/admin/settings", { method: "PATCH", cookie: admin, json: { defaultNumberId: off.id } }))).status).toBe(400);
    expect((await settingsRoute.PATCH(req("/api/admin/settings", { method: "PATCH", cookie: admin, json: { defaultNumberId: "nope" } }))).status).toBe(400);
  });

  it("lists numbers with default flag and assigned campaigns", async () => {
    const a = (await addNumber("A", "+919876543210")).data;
    await settingsRoute.PATCH(req("/api/admin/settings", { method: "PATCH", cookie: admin, json: { defaultNumberId: a.id } }));
    await campaignsRoute.POST(req("/api/admin/campaigns", { method: "POST", cookie: admin, json: { name: "Dec", slug: "december01", assignedNumberId: a.id } }));
    const list = await body<{ id: string; isDefault: boolean; assignedCampaigns: { slug: string }[] }[]>(await numbersRoute.GET(req("/api/admin/numbers", { cookie: manager })));
    expect(list.data[0]!.isDefault).toBe(true);
    expect(list.data[0]!.assignedCampaigns.map((c) => c.slug)).toEqual(["december01"]);
  });
});
