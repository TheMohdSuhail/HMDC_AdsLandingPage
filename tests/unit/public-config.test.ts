import { describe, expect, it } from "vitest";
import { buildPublicConfig } from "@/services/campaigns/public";
import { A, camp, settings } from "./fixtures";

describe("public landing config (test 28, unit)", () => {
  const s = settings({ defaultNumberId: "num-default", pixelEnabled: true, globalMetaPixelId: "1111111111" });

  it("never contains phone numbers, number ids, notes or fallback details", () => {
    const c = camp("c1", { assignedNumberId: "num-a", fallbackNumberId: "num-b", fallbackPolicy: "specific_number", heading: "Hi", whatsappMessage: `call ${A}` });
    const json = JSON.stringify(buildPublicConfig(c, s, true));
    for (const secret of [A, "num-a", "num-b", "num-default", "assignedNumberId", "fallback", "whatsappMessage", "internalNotes", "phoneNumber"]) {
      expect(json).not.toContain(secret);
    }
  });

  it("uses campaign overrides only when set and active", () => {
    const c = camp("c1", { heading: "Campaign heading", ctaText: "", metaPixelId: "2222222222" });
    const cfg = buildPublicConfig(c, s, true);
    expect(cfg.heading).toBe("Campaign heading");
    expect(cfg.ctaText).toBe(s.siteConfiguration.defaultCtaText);
    expect(cfg.tracking.pixelId).toBe("2222222222");
    const off = buildPublicConfig({ ...c, isActive: false }, s, true);
    expect(off.status).toBe("inactive");
    expect(off.heading).toBe(s.siteConfiguration.defaultHeading);
    expect(buildPublicConfig(null, s, true).status).toBe("not_found");
    expect(buildPublicConfig(null, s, false).status).toBe("default");
  });

  it("does not expose a pixel id when the pixel is disabled", () => {
    const cfg = buildPublicConfig(camp("c", { metaPixelId: "2222222222" }), settings({ pixelEnabled: false }), true);
    expect(cfg.tracking.pixelEnabled).toBe(false);
    expect(cfg.tracking.pixelId).toBe("");
  });
});
