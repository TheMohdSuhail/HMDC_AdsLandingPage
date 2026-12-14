"use client";

import { gaEvent, getSessionId, newEventId, pixelTrack } from "./client";

/** Queues the click events and returns the redirect link with session and event ids added. */
export function trackWhatsAppOpen(href: string, campaignSlug: string): string {
  try {
    const url = new URL(href, window.location.origin);
    const cid = newEventId();
    url.searchParams.set("sid", getSessionId());
    url.searchParams.set("cid", cid);
    pixelTrack("Contact", { content_name: campaignSlug || "default" }, cid);
    gaEvent("whatsapp_cta_click", { campaign_slug: campaignSlug || "default" });
    return url.pathname + url.search;
  } catch {
    return href; // tracking must never block navigation
  }
}
