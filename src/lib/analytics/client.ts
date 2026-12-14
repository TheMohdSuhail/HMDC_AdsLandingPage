"use client";

/**
 * Browser-side tracking helpers. Nothing here sends personal information,
 * phone numbers or WhatsApp message text to Meta or Google.
 */

type Fbq = ((...args: unknown[]) => void) & { callMethod?: (...a: unknown[]) => void; queue?: unknown[]; loaded?: boolean; version?: string; push?: unknown };
declare global {
  interface Window {
    fbq?: Fbq;
    _fbq?: Fbq;
    gtag?: (...args: unknown[]) => void;
    dataLayer?: unknown[];
    __hmPixelIds?: Set<string>;
    __hmGaIds?: Set<string>;
  }
}

const SID_KEY = "hm_sid";
const CONSENT_KEY = "hm_consent";

function safeStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function uuid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) =>
    (Number(c) ^ (Math.random() * 16) >> (Number(c) / 4)).toString(16),
  );
}

/**
 * Anonymous visitor session id: random, first-party, rotated every 24 hours.
 * Used only to estimate unique visitors. Not linked to any identity.
 */
export function getSessionId(): string {
  const store = safeStorage();
  const now = Date.now();
  try {
    const raw = store?.getItem(SID_KEY);
    if (raw) {
      const { id, exp } = JSON.parse(raw) as { id: string; exp: number };
      if (id && exp > now) return id;
    }
  } catch {
    /* fall through */
  }
  const id = uuid();
  try {
    store?.setItem(SID_KEY, JSON.stringify({ id, exp: now + 86_400_000 }));
  } catch {
    /* storage blocked: id lives for this page only */
  }
  return id;
}

export function newEventId(): string {
  return uuid();
}

export type ConsentState = "granted" | "denied" | "unset";

export function readConsent(): ConsentState {
  const v = safeStorage()?.getItem(CONSENT_KEY);
  return v === "granted" || v === "denied" ? v : "unset";
}

export function writeConsent(v: "granted" | "denied") {
  try {
    safeStorage()?.setItem(CONSENT_KEY, v);
  } catch {
    /* ignore */
  }
}

/** First-party analytics event (PageView / ViewContent). Fire-and-forget. */
export function sendServerEvent(body: {
  eventId: string;
  eventType: "PageView" | "ViewContent";
  campaignSlug: string;
  sessionId: string;
  attribution: import("@/types").Attribution;
  referrer: string;
}) {
  const payload = JSON.stringify(body);
  try {
    void fetch("/api/public/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: payload,
      keepalive: true,
    }).catch(() => undefined);
  } catch {
    /* analytics must never break the page */
  }
}

/** Load the Meta Pixel base code once, and init each pixel id only once. */
export function loadMetaPixel(pixelId: string): boolean {
  if (!pixelId) return false;
  const w = window;
  w.__hmPixelIds ??= new Set();
  if (!w.fbq) {
    const fbq: Fbq = function (...args: unknown[]) {
      if (fbq.callMethod) fbq.callMethod(...args);
      else fbq.queue!.push(args);
    } as Fbq;
    fbq.push = fbq;
    fbq.loaded = true;
    fbq.version = "2.0";
    fbq.queue = [];
    w.fbq = fbq;
    w._fbq = fbq;
    const s = document.createElement("script");
    s.async = true;
    s.src = "https://connect.facebook.net/en_US/fbevents.js";
    document.head.appendChild(s);
  }
  if (!w.__hmPixelIds.has(pixelId)) {
    w.fbq!("init", pixelId);
    w.__hmPixelIds.add(pixelId);
  }
  return true;
}

export function pixelTrack(event: "PageView" | "ViewContent" | "Contact", params?: Record<string, string>, eventId?: string) {
  if (typeof window === "undefined" || !window.fbq) return;
  try {
    window.fbq("track", event, params ?? {}, eventId ? { eventID: eventId } : undefined);
  } catch {
    /* ignore */
  }
}

/** Load GA4 once per measurement id. */
export function loadGa(measurementId: string, campaignSlug: string): boolean {
  if (!measurementId) return false;
  const w = window;
  w.__hmGaIds ??= new Set();
  if (w.__hmGaIds.has(measurementId)) return true;
  w.dataLayer = w.dataLayer || [];
  if (!w.gtag) {
    w.gtag = function gtag() {
      // eslint-disable-next-line prefer-rest-params
      w.dataLayer!.push(arguments);
    };
    const s = document.createElement("script");
    s.async = true;
    s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
    document.head.appendChild(s);
    w.gtag("js", new Date());
  }
  w.gtag("config", measurementId, { campaign_slug: campaignSlug || "default" });
  w.__hmGaIds.add(measurementId);
  return true;
}

export function gaEvent(name: string, params: Record<string, string>) {
  if (typeof window === "undefined" || !window.gtag) return;
  try {
    window.gtag("event", name, params);
  } catch {
    /* ignore */
  }
}
