"use client";

import { useEffect, useState } from "react";
import { trackWhatsAppOpen } from "@/lib/analytics/whatsapp-open";

/** Seconds the landing page is shown before WhatsApp opens by itself. */
const AUTO_OPEN_SECONDS = 3;
/** After WhatsApp has opened once, a returning visitor must tap the button for this long. */
const REPEAT_AFTER_MS = 24 * 60 * 60 * 1000;

const storageKey = (campaignSlug: string) => `hm_wa_opened:${campaignSlug || "default"}`;

function openedRecently(campaignSlug: string): boolean {
  try {
    const at = Number(localStorage.getItem(storageKey(campaignSlug)));
    return at > 0 && Date.now() - at < REPEAT_AFTER_MS;
  } catch {
    return false; // storage blocked: the Back-button check below still applies
  }
}

function rememberOpened(campaignSlug: string) {
  try {
    localStorage.setItem(storageKey(campaignSlug), String(Date.now()));
  } catch {
    /* ignore */
  }
}

/**
 * Opens WhatsApp without a tap on the first visit. A visitor who comes back to
 * the same campaign page stays on it and uses the button. Also cancelled when
 * they follow any link first, and paused while the tab is in the background.
 */
export function AutoOpenWhatsApp({ href, campaignSlug }: { href: string; campaignSlug: string }) {
  const [left, setLeft] = useState<number | null>(null);

  useEffect(() => {
    const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    if (nav?.type === "back_forward" || openedRecently(campaignSlug)) return;

    let remaining = AUTO_OPEN_SECONDS;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the countdown can only start in the browser
    setLeft(remaining);
    const stop = () => {
      clearInterval(timer);
      setLeft(null);
    };
    const timer = setInterval(() => {
      if (document.hidden) return;
      remaining -= 1;
      if (remaining > 0) return setLeft(remaining);
      stop();
      rememberOpened(campaignSlug);
      window.location.assign(trackWhatsAppOpen(href, campaignSlug));
    }, 1000);
    const onClick = (e: MouseEvent) => {
      const link = (e.target as Element | null)?.closest?.("a");
      if (!link) return;
      stop();
      if (link.pathname === "/api/public/whatsapp-redirect") rememberOpened(campaignSlug);
    };
    document.addEventListener("click", onClick);
    return () => {
      clearInterval(timer);
      document.removeEventListener("click", onClick);
    };
  }, [href, campaignSlug]);

  if (left === null) return null;
  return <p className="text-sm text-muted">Opening WhatsApp in {left}…</p>;
}
