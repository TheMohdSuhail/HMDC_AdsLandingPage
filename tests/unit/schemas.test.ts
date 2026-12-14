import { describe, expect, it } from "vitest";
import {
  campaignCreateSchema,
  numberCreateSchema,
  redirectQuerySchema,
  safeSlug,
  settingsUpdateSchema,
  slugSchema,
  trackEventSchema,
} from "@/lib/validation/schemas";

describe("validation (test 30 & 29)", () => {
  it("slugs: lowercase, safe characters only", () => {
    expect(slugSchema.parse(" December01 ")).toBe("december01");
    for (const bad of ["", "a b", "../x", "x/y", "-start", "end-", "a".repeat(61), "<script>"]) {
      expect(slugSchema.safeParse(bad).success).toBe(false);
    }
    expect(safeSlug("Meta01")).toBe("meta01");
    expect(safeSlug("bad slug!")).toBe("");
  });

  it("number payloads reject unknown fields and long text", () => {
    expect(numberCreateSchema.safeParse({ label: "A", phoneNumber: "+919876543210", isAdmin: true }).success).toBe(false);
    expect(numberCreateSchema.safeParse({ label: "", phoneNumber: "+919876543210" }).success).toBe(false);
    expect(numberCreateSchema.safeParse({ label: "x".repeat(81), phoneNumber: "1" }).success).toBe(false);
    const ok = numberCreateSchema.parse({ label: "  Sales \u0000 ", phoneNumber: "+919876543210" });
    expect(ok.label).toBe("Sales");
    expect(ok.isActive).toBe(true);
  });

  it("campaign payloads validate colours, ids, images and the specific-number rule", () => {
    const base = { name: "Dec", slug: "december01" };
    expect(campaignCreateSchema.safeParse(base).success).toBe(true);
    expect(campaignCreateSchema.safeParse({ ...base, themeConfiguration: { ctaColor: "red" } }).success).toBe(false);
    expect(campaignCreateSchema.safeParse({ ...base, metaPixelId: "abc" }).success).toBe(false);
    expect(campaignCreateSchema.safeParse({ ...base, googleAnalyticsId: "UA-1" }).success).toBe(false);
    expect(campaignCreateSchema.safeParse({ ...base, heroImageUrl: "https://evil.example/x.png" }).success).toBe(false);
    expect(campaignCreateSchema.safeParse({ ...base, heroImageUrl: "javascript:alert(1)" }).success).toBe(false);
    expect(campaignCreateSchema.safeParse({ ...base, heroImageUrl: "https://firebasestorage.googleapis.com/v0/b/x/o/a.png" }).success).toBe(true);
    expect(campaignCreateSchema.safeParse({ ...base, fallbackPolicy: "specific_number" }).success).toBe(false);
    expect(campaignCreateSchema.safeParse({ ...base, distribution: { mode: "round_robin" } }).success).toBe(false);
    expect(campaignCreateSchema.safeParse({ ...base, assignedNumberId: "../../admin" }).success).toBe(false);
  });

  it("settings payloads are strict", () => {
    expect(settingsUpdateSchema.safeParse({ pixelEnabled: true, globalMetaPixelId: "1234567890" }).success).toBe(true);
    expect(settingsUpdateSchema.safeParse({ adminOverride: true }).success).toBe(false);
    expect(settingsUpdateSchema.safeParse({ siteConfiguration: { privacyPolicyUrl: "http://insecure" } }).success).toBe(false);
  });

  it("browsers cannot report WhatsApp clicks or arbitrary event types", () => {
    const base = { eventId: crypto.randomUUID(), campaignSlug: "x", sessionId: "abcdefgh12" };
    expect(trackEventSchema.safeParse({ ...base, eventType: "PageView" }).success).toBe(true);
    expect(trackEventSchema.safeParse({ ...base, eventType: "WhatsAppClick" }).success).toBe(false);
    expect(trackEventSchema.safeParse({ ...base, eventType: "PageView", numberId: "abc" }).success).toBe(false);
    expect(trackEventSchema.safeParse({ ...base, eventId: "not-a-uuid", eventType: "PageView" }).success).toBe(false);
  });

  it("29: redirect query drops any destination supplied by the visitor", () => {
    const q = redirectQuerySchema.parse({ campaign: "meta01", phone: "910000000000", to: "910000000000", number: "1", wa: "x" });
    expect(q).toEqual({ campaign: "meta01" });
  });
});
