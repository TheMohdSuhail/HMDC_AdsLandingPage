import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/services/tracking", async (orig) => ({
  ...(await orig<typeof import("@/services/tracking")>()),
  recordEvent: vi.fn(async () => {
    throw new Error("Simulated Firestore outage while writing analytics");
  }),
}));

import { FieldValue } from "firebase-admin/firestore";
import * as redirectRoute from "@/app/api/public/whatsapp-redirect/route";
import { adminDb } from "@/lib/firebase/admin";
import { COL } from "@/lib/firestore/collections";
import { recordEvent } from "@/services/tracking";
import { req, resetAll } from "./helpers";

beforeEach(resetAll);

describe("redirect resilience (test 47)", () => {
  it("still redirects to WhatsApp when analytics recording fails", async () => {
    await adminDb().collection(COL.numbers).doc("a").set({ label: "a", phoneNumber: "919876543210", isActive: true, createdAt: FieldValue.serverTimestamp() });
    await adminDb().collection(COL.campaigns).doc("c").set({ name: "c", slug: "c1", isActive: true, assignedNumberId: "a", fallbackPolicy: "none" });
    await adminDb().collection(COL.campaignSlugs).doc("c1").set({ campaignId: "c" });
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const res = await redirectRoute.GET(req("/api/public/whatsapp-redirect?campaign=c1"));
    expect(recordEvent).toHaveBeenCalledOnce();
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toContain("wa.me/919876543210");
    expect(errSpy).toHaveBeenCalled();
    errSpy.mockRestore();
  });
});
