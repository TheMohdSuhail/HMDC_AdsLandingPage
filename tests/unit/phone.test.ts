import { describe, expect, it } from "vitest";
import { formatPhoneForDisplay, isDeliverableDigits, normalizePhone } from "@/lib/whatsapp/phone";

describe("international phone validation (test 7)", () => {
  it.each([
    ["+91 98765 43210", "IN", "919876543210", "IN"],
    ["919876543210", "", "919876543210", "IN"],
    ["0091-98765-43210", "", "919876543210", "IN"],
    ["09876543210", "IN", "919876543210", "IN"],
    ["+971 50 123 4567", "AE", "971501234567", "AE"],
    ["+1 (415) 555-2671", "", "14155552671", "US"],
    ["+44 7400 123456", "GB", "447400123456", "GB"],
  ])("accepts %s", (raw, cc, digits, country) => {
    expect(normalizePhone(raw, cc)).toEqual({ digits, countryCode: country });
  });

  it.each([
    ["", ""],
    ["12345", ""],
    ["+91 98765", "IN"], // too short for India
    ["+91 98765 432101", "IN"], // too long for India
    ["91987654321a", ""],
    ["javascript:alert(1)", ""],
    ["+91 98765 43210", "AE"], // country mismatch
    ["1".repeat(20), ""],
  ])("rejects %s", (raw, cc) => {
    expect(normalizePhone(raw, cc)).toBeNull();
  });

  it("does not assume one length for every country", () => {
    expect(normalizePhone("+971501234567")?.digits).toHaveLength(12);
    expect(normalizePhone("+14155552671")?.digits).toHaveLength(11);
    expect(normalizePhone("+919876543210")?.digits).toHaveLength(12);
  });

  it("checks stored digits at redirect time", () => {
    expect(isDeliverableDigits("919876543210")).toBe(true);
    expect(isDeliverableDigits("+919876543210")).toBe(false);
    expect(isDeliverableDigits("0000000")).toBe(false);
    expect(isDeliverableDigits(undefined)).toBe(false);
    expect(formatPhoneForDisplay("919876543210")).toBe("+91 98765 43210");
  });
});
