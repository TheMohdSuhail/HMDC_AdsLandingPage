"use client";

import { useEffect, useState } from "react";
import {
  getSessionId,
  loadGa,
  loadMetaPixel,
  newEventId,
  pixelTrack,
  readConsent,
  sendServerEvent,
  writeConsent,
  type ConsentState,
} from "@/lib/analytics/client";
import type { Attribution, PublicLandingConfig } from "@/types";

/** Page-load guard shared across React re-renders and StrictMode double effects. */
const fired = new Set<string>();

interface Props {
  tracking: PublicLandingConfig["tracking"];
  campaignSlug: string;
  attribution: Attribution;
}

export function TrackingManager({ tracking, campaignSlug, attribution }: Props) {
  const needsConsent = tracking.consent.mode === "banner";
  const hasThirdParty = tracking.pixelEnabled || tracking.gaEnabled;
  const [consent, setConsent] = useState<ConsentState>("unset");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read browser-only storage after hydration
    setConsent(needsConsent ? readConsent() : "granted");
    setReady(true);
  }, [needsConsent]);

  // First-party, anonymous analytics (our own Firestore counters).
  useEffect(() => {
    const key = `server:${location.pathname}${location.search}`;
    if (fired.has(key)) return;
    fired.add(key);
    const sessionId = getSessionId();
    const common = { campaignSlug, sessionId, attribution, referrer: document.referrer || "" };
    sendServerEvent({ ...common, eventId: newEventId(), eventType: "PageView" });
    sendServerEvent({ ...common, eventId: newEventId(), eventType: "ViewContent" });
  }, [campaignSlug, attribution]);

  // Third-party tags: only after consent (when the banner is enabled).
  useEffect(() => {
    if (!ready || consent !== "granted") return;
    const key = `tags:${location.pathname}${location.search}`;
    if (fired.has(key)) return;
    fired.add(key);
    if (tracking.pixelEnabled && loadMetaPixel(tracking.pixelId)) {
      pixelTrack("PageView");
      pixelTrack("ViewContent", { content_name: campaignSlug || "default", content_category: "whatsapp_landing" });
    }
    if (tracking.gaEnabled) loadGa(tracking.gaId, campaignSlug);
  }, [ready, consent, tracking, campaignSlug]);

  if (!ready || !needsConsent || !hasThirdParty || consent !== "unset") return null;

  return (
    <div
      role="dialog"
      aria-live="polite"
      aria-label="Cookie consent"
      className="fixed inset-x-3 bottom-24 z-50 mx-auto max-w-lg rounded-2xl border border-line bg-white p-4 shadow-xl sm:bottom-6"
    >
      <p className="text-sm text-muted">{tracking.consent.bannerText}</p>
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          className="flex-1 rounded-full bg-forest px-4 py-2 text-sm font-medium text-white"
          onClick={() => {
            writeConsent("granted");
            setConsent("granted");
          }}
        >
          Accept
        </button>
        <button
          type="button"
          className="flex-1 rounded-full border border-line px-4 py-2 text-sm font-medium text-ink"
          onClick={() => {
            writeConsent("denied");
            setConsent("denied");
          }}
        >
          Decline
        </button>
      </div>
    </div>
  );
}
