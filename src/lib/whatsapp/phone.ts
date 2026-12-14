import { parsePhoneNumberFromString, type CountryCode } from "libphonenumber-js/max";

export interface NormalizedPhone {
  /** International digits only, no plus sign, e.g. 919876543210 */
  digits: string;
  countryCode: string;
}

/**
 * Normalise an admin-entered phone number to WhatsApp's digits-only
 * international format and validate it against real numbering-plan metadata
 * (country-specific lengths, not a single fixed length).
 *
 * Accepts "+91 98765 43210", "0091-9876543210", "919876543210", or a national
 * number such as "09876543210" together with countryCode "IN".
 */
export function normalizePhone(raw: string, countryCode?: string): NormalizedPhone | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 32) return null;
  if (/[^\d\s()+\-.]/.test(trimmed)) return null;

  let digits = trimmed.replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.length < 7 || digits.length > 15) return null;

  const cc = countryCode?.trim().toUpperCase() || undefined;
  const country = cc && /^[A-Z]{2}$/.test(cc) ? (cc as CountryCode) : undefined;

  // 1) International form ("+<digits>").
  let parsed = parsePhoneNumberFromString(`+${digits}`);
  // 2) National form for the selected country, when the input had no "+" and
  //    the international parse did not validate.
  if ((!parsed || !parsed.isValid()) && country && !trimmed.startsWith("+")) {
    parsed = parsePhoneNumberFromString(trimmed, country);
  }
  if (!parsed || !parsed.isValid()) return null;

  const detected = parsed.country ?? null;
  if (country && detected && detected !== country) return null;

  return {
    digits: parsed.number.replace(/^\+/, ""),
    countryCode: detected ?? country ?? "",
  };
}

/** Cheap structural check used at redirect time (number was validated on save). */
export function isDeliverableDigits(value: unknown): value is string {
  if (typeof value !== "string" || !/^[1-9]\d{6,14}$/.test(value)) return false;
  const parsed = parsePhoneNumberFromString(`+${value}`);
  return !!parsed && parsed.isValid();
}

/** Display helper for the admin UI: "+91 98765 43210". */
export function formatPhoneForDisplay(digits: string): string {
  const parsed = parsePhoneNumberFromString(`+${digits}`);
  return parsed ? parsed.formatInternational() : `+${digits}`;
}
