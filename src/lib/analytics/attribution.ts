import type { Attribution } from "@/types";

export const EMPTY_ATTRIBUTION: Attribution = {
  utmSource: "",
  utmMedium: "",
  utmCampaign: "",
  utmContent: "",
  utmTerm: "",
  fbclid: "",
};

/** Read attribution parameters from a URLSearchParams-like object. */
export function attributionFromParams(get: (key: string) => string | null | undefined): Attribution {
  const v = (k: string) => (get(k) ?? "").toString().slice(0, 200);
  return {
    utmSource: v("utm_source"),
    utmMedium: v("utm_medium"),
    utmCampaign: v("utm_campaign"),
    utmContent: v("utm_content"),
    utmTerm: v("utm_term"),
    fbclid: v("fbclid"),
  };
}

/** Bucket used for the "Traffic Source Distribution" chart. Safe as a Firestore field key. */
export function sourceKey(utmSource: string, referrer: string): string {
  const raw = utmSource.trim().toLowerCase();
  if (raw) {
    const cleaned = raw.replace(/[^a-z0-9_-]/g, "_").slice(0, 40);
    if (/^(fb|facebook|meta)/.test(cleaned)) return "facebook";
    if (/^(ig|instagram)/.test(cleaned)) return "instagram";
    return cleaned || "other";
  }
  if (!referrer) return "direct";
  try {
    const host = new URL(referrer).hostname.replace(/^www\./, "");
    if (/facebook\.com$|fb\.com$|fb\.me$/.test(host)) return "facebook";
    if (/instagram\.com$/.test(host)) return "instagram";
    if (/google\./.test(host)) return "google";
    return "referral";
  } catch {
    return "other";
  }
}

const BOT_RE =
  /bot|crawler|spider|crawling|facebookexternalhit|facebookcatalog|meta-externalagent|slurp|bingpreview|headlesschrome|lighthouse|pingdom|uptime|curl\/|wget\/|python-requests|axios\//i;

export type DeviceType = "mobile" | "tablet" | "desktop" | "bot" | "unknown";

export function deviceTypeFromUserAgent(ua: string): DeviceType {
  if (!ua) return "unknown";
  if (BOT_RE.test(ua)) return "bot";
  if (/ipad|tablet|(android(?!.*mobile))/i.test(ua)) return "tablet";
  if (/mobi|iphone|ipod|android/i.test(ua)) return "mobile";
  return "desktop";
}
