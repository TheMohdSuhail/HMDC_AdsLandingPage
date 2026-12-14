import { describe, expect, it } from "vitest";
import { buildWhatsAppUrl, numberIdsToLoad, resolveDestination } from "@/lib/whatsapp/resolve";
import { A, B, D, camp, num, settings } from "./fixtures";

const nums = (...n: ReturnType<typeof num>[]) => new Map(n.map((x) => [x.id, x]));
const s = settings({ defaultNumberId: "d" });

describe("number selection & fallback (tests 16–24)", () => {
  it("16: valid active campaign with active number uses the assigned number", () => {
    const r = resolveDestination({ slugProvided: true, campaign: camp("c", { assignedNumberId: "a" }), numbers: nums(num("a", A), num("d", D)), settings: s });
    expect(r.ok && r.number.phoneNumber).toBe(A);
    expect(r.ok && r.reason).toBe("campaign_assigned");
  });

  it("17: missing campaign parameter uses the default number", () => {
    const r = resolveDestination({ slugProvided: false, campaign: null, numbers: nums(num("d", D)), settings: s });
    expect(r.ok && r.number.phoneNumber).toBe(D);
    expect(r.ok && r.reason).toBe("no_campaign_param");
  });

  it("18: invalid campaign slug uses the default number", () => {
    const r = resolveDestination({ slugProvided: true, campaign: null, numbers: nums(num("d", D)), settings: s });
    expect(r.ok && r.reason).toBe("unknown_campaign");
  });

  it("19: inactive campaign shows inactive page unless a fallback is explicitly configured", () => {
    const off = camp("c", { assignedNumberId: "a", isActive: false, fallbackPolicy: "none" });
    expect(resolveDestination({ slugProvided: true, campaign: off, numbers: nums(num("a", A), num("d", D)), settings: s })).toMatchObject({ ok: false, code: "CAMPAIGN_INACTIVE" });
    const withFb = camp("c", { assignedNumberId: "a", isActive: false, fallbackPolicy: "specific_number", fallbackNumberId: "b" });
    const r = resolveDestination({ slugProvided: true, campaign: withFb, numbers: nums(num("a", A), num("b", B), num("d", D)), settings: s });
    expect(r.ok && r.number.phoneNumber).toBe(B);
    // Never the inactive campaign's own number.
    expect(r.ok && r.number.phoneNumber).not.toBe(A);
  });

  it("20: disabled assigned number is never used; safe fallback applies", () => {
    const c = camp("c", { assignedNumberId: "a", fallbackPolicy: "default_number" });
    const r = resolveDestination({ slugProvided: true, campaign: c, numbers: nums(num("a", A, { isActive: false }), num("d", D)), settings: s });
    expect(r.ok && r.number.phoneNumber).toBe(D);
    const none = camp("c", { assignedNumberId: "a", fallbackPolicy: "none" });
    expect(resolveDestination({ slugProvided: true, campaign: none, numbers: nums(num("a", A, { isActive: false }), num("d", D)), settings: s })).toMatchObject({ ok: false, code: "ASSIGNED_NUMBER_UNAVAILABLE" });
  });

  it("21: missing / deleted assigned number is treated as invalid", () => {
    const c = camp("c", { assignedNumberId: "deleted", fallbackPolicy: "inherit" });
    const r = resolveDestination({ slugProvided: true, campaign: c, numbers: nums(num("d", D)), settings: s });
    expect(r.ok && r.reason).toBe("assigned_unavailable_fallback");
    const strict = settings({ defaultNumberId: "d" }, "none");
    expect(resolveDestination({ slugProvided: true, campaign: c, numbers: nums(num("d", D)), settings: strict }).ok).toBe(false);
    const unassigned = camp("c", { assignedNumberId: null, fallbackPolicy: "none" });
    expect(resolveDestination({ slugProvided: true, campaign: unassigned, numbers: nums(num("d", D)), settings: s }).ok).toBe(false);
  });

  it("22: missing default number → error page, and an inactive default is never used", () => {
    expect(resolveDestination({ slugProvided: false, campaign: null, numbers: nums(), settings: settings({ defaultNumberId: null }) })).toMatchObject({ ok: false, code: "DEFAULT_NUMBER_MISSING" });
    expect(resolveDestination({ slugProvided: false, campaign: null, numbers: nums(num("d", D, { isActive: false })), settings: s }).ok).toBe(false);
  });

  it("23: an invalid stored destination number is rejected", () => {
    const c = camp("c", { assignedNumberId: "bad", fallbackPolicy: "none" });
    expect(resolveDestination({ slugProvided: true, campaign: c, numbers: nums(num("bad", "12")), settings: s }).ok).toBe(false);
    expect(() => buildWhatsAppUrl("+91 98765", "hi")).toThrow();
  });

  it("24: pre-filled message is URL-encoded, with campaign → number → global precedence", () => {
    const msg = "Namaste! I'd like info on Gold Shilajit & HM 41 — price? 🙏";
    const url = buildWhatsAppUrl(A, msg);
    expect(url.startsWith(`https://wa.me/${A}?text=`)).toBe(true);
    expect(decodeURIComponent(url.split("text=")[1]!)).toBe(msg);
    expect(url).not.toContain(" ");
    expect(url).not.toContain("&HM");
    expect(buildWhatsAppUrl(A, "   ")).toBe(`https://wa.me/${A}`);

    const n = num("a", A, { defaultMessage: "number msg" });
    const withCampaignMsg = resolveDestination({ slugProvided: true, campaign: camp("c", { assignedNumberId: "a", whatsappMessage: "campaign msg" }), numbers: nums(n), settings: s });
    expect(withCampaignMsg.ok && withCampaignMsg.message).toBe("campaign msg");
    const withNumberMsg = resolveDestination({ slugProvided: true, campaign: camp("c", { assignedNumberId: "a" }), numbers: nums(n), settings: s });
    expect(withNumberMsg.ok && withNumberMsg.message).toBe("number msg");
    const globalMsg = resolveDestination({ slugProvided: true, campaign: camp("c", { assignedNumberId: "a" }), numbers: nums(num("a", A)), settings: s });
    expect(globalMsg.ok && globalMsg.message).toBe(s.siteConfiguration.defaultWhatsappMessage);
    const ended = resolveDestination({ slugProvided: true, campaign: camp("c", { isActive: false, whatsappMessage: "Diwali ad", fallbackPolicy: "default_number" }), numbers: nums(num("d", D)), settings: s });
    expect(ended.ok && ended.message).toBe(s.siteConfiguration.defaultWhatsappMessage);
  });

  it("14 (logic): the resolver uses whatever assignment it is given — no stale copy", () => {
    const numbers = nums(num("a", A), num("b", B), num("d", D));
    const before = resolveDestination({ slugProvided: true, campaign: camp("december01", { assignedNumberId: "a" }), numbers, settings: s });
    const after = resolveDestination({ slugProvided: true, campaign: camp("december01", { assignedNumberId: "b" }), numbers, settings: s });
    expect(before.ok && before.number.phoneNumber).toBe(A);
    expect(after.ok && after.number.phoneNumber).toBe(B);
  });

  it("loads only the numbers the decision can need", () => {
    expect(numberIdsToLoad(camp("c", { assignedNumberId: "a", fallbackNumberId: "b" }), s).sort()).toEqual(["a", "b", "d"]);
  });
});
