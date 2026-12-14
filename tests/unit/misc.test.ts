import { describe, expect, it } from "vitest";
import { deviceTypeFromUserAgent, sourceKey } from "@/lib/analytics/attribution";
import { can } from "@/lib/auth/roles";
import { addDays, dayKey, daysBetween, presetRange } from "@/lib/utils/dates";
import { rateLimit, resetRateLimits } from "@/lib/rate-limit";

describe("rate limiting (test 31, unit)", () => {
  it("blocks after the limit and resets after the window", () => {
    resetRateLimits();
    const t = 1_000_000;
    for (let i = 0; i < 5; i++) expect(rateLimit("k", 5, 60_000, t).allowed).toBe(true);
    const blocked = rateLimit("k", 5, 60_000, t + 1);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
    expect(rateLimit("k", 5, 60_000, t + 60_001).allowed).toBe(true);
    expect(rateLimit("other", 5, 60_000, t).allowed).toBe(true);
  });
});

describe("roles", () => {
  it("enforces the role hierarchy", () => {
    expect(can("analyst", "view")).toBe(true);
    expect(can("analyst", "manage_numbers")).toBe(false);
    expect(can("manager", "manage_campaigns")).toBe(true);
    expect(can("manager", "delete_numbers")).toBe(false);
    expect(can("admin", "manage_settings")).toBe(true);
    expect(can("admin", "manage_admins")).toBe(false);
    expect(can("super_admin", "manage_admins")).toBe(true);
  });
});

describe("attribution helpers", () => {
  it("buckets traffic sources", () => {
    expect(sourceKey("FB", "")).toBe("facebook");
    expect(sourceKey("ig_story", "")).toBe("instagram");
    expect(sourceKey("", "https://l.facebook.com/")).toBe("facebook");
    expect(sourceKey("", "")).toBe("direct");
    expect(sourceKey("news.letter$", "")).toBe("news_letter_");
  });
  it("detects devices and bots", () => {
    expect(deviceTypeFromUserAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)")).toBe("mobile");
    expect(deviceTypeFromUserAgent("Mozilla/5.0 (Linux; Android 14; Pixel 8) Mobile")).toBe("mobile");
    expect(deviceTypeFromUserAgent("Mozilla/5.0 (iPad; CPU OS 17_0)")).toBe("tablet");
    expect(deviceTypeFromUserAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64)")).toBe("desktop");
    expect(deviceTypeFromUserAgent("facebookexternalhit/1.1")).toBe("bot");
  });
});

describe("date ranges (test 40, unit)", () => {
  it("computes presets in the analytics time zone", () => {
    expect(dayKey(new Date("2026-12-11T20:00:00Z"), "Asia/Kolkata")).toBe("2026-12-12");
    expect(presetRange("last7", "2026-12-12")).toEqual({ from: "2026-12-06", to: "2026-12-12" });
    expect(presetRange("lastMonth", "2026-03-15")).toEqual({ from: "2026-02-01", to: "2026-02-28" });
    expect(presetRange("thisMonth", "2026-12-12")).toEqual({ from: "2026-12-01", to: "2026-12-12" });
    expect(presetRange("yesterday", "2027-01-01")).toEqual({ from: "2026-12-31", to: "2026-12-31" });
    expect(daysBetween("2026-12-30", "2027-01-02")).toEqual(["2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02"]);
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
  });
});
