"use client";

import type { CSSProperties, MouseEvent } from "react";
import { trackWhatsAppOpen } from "@/lib/analytics/whatsapp-open";

interface Props {
  href: string;
  label: string;
  color: string;
  campaignSlug: string;
  variant?: "hero" | "sticky";
}

function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className} fill="currentColor">
      <path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.08c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35zM12.05 21.5h-.01a9.4 9.4 0 0 1-4.8-1.31l-.34-.2-3.57.94.95-3.48-.22-.36a9.4 9.4 0 0 1-1.44-5.02c0-5.2 4.24-9.44 9.45-9.44 2.52 0 4.89.98 6.68 2.77a9.38 9.38 0 0 1 2.76 6.68c0 5.2-4.24 9.43-9.45 9.43zm8.04-17.47A11.3 11.3 0 0 0 12.04.7C5.78.7.68 5.8.68 12.06c0 2 .52 3.96 1.52 5.68L.58 23.7l6.1-1.6a11.33 11.33 0 0 0 5.36 1.37h.01c6.26 0 11.36-5.1 11.36-11.36 0-3.03-1.18-5.89-3.32-8.03z" />
    </svg>
  );
}

/**
 * A plain link to the server redirect endpoint, so navigation is synchronous
 * and works in in-app browsers (Facebook/Instagram), iOS Safari and Android.
 * Pixel/GA calls are queued without awaiting; they cannot block the redirect.
 */
export function WhatsAppCta({ href, label, color, campaignSlug, variant = "hero" }: Props) {
  function onClick(e: MouseEvent<HTMLAnchorElement>) {
    e.currentTarget.href = trackWhatsAppOpen(e.currentTarget.href, campaignSlug);
  }

  const style = { "--cta": color } as CSSProperties;

  if (variant === "sticky") {
    return (
      <a
        href={href}
        onClick={onClick}
        style={style}
        rel="nofollow noopener"
        className="flex w-full items-center justify-center gap-2 rounded-full bg-[var(--cta)] min-h-11 px-5 py-2.5 text-sm font-semibold text-white shadow-lg active:scale-[0.98]"
      >
        <WhatsAppIcon className="h-5 w-5" />
        {label}
      </a>
    );
  }

  return (
    <a
      href={href}
      onClick={onClick}
      style={style}
      rel="nofollow noopener"
      className="hm-cta-pulse inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[var(--cta)] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_10px_30px_-10px_rgba(37,211,102,0.8)] transition-transform hover:-translate-y-0.5 active:scale-[0.98] sm:min-h-14 sm:gap-3 sm:px-8 sm:py-4 sm:text-lg"
    >
      <WhatsAppIcon className="h-5 w-5 sm:h-6 sm:w-6" />
      {label}
    </a>
  );
}
