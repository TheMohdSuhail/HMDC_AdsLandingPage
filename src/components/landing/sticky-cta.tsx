"use client";

import { useEffect, useState, type ReactNode } from "react";

/**
 * Mobile-only bottom bar that appears once the main WhatsApp button has
 * scrolled out of view, so the button is always one tap away without
 * showing two identical buttons at once.
 */
export function StickyCta({ watchId, children }: { watchId: string; children: ReactNode }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const el = document.getElementById(watchId);
    if (!el || typeof IntersectionObserver === "undefined") {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- no observer support: always show the bar
      setShow(true);
      return;
    }
    const io = new IntersectionObserver(([entry]) => setShow(!entry!.isIntersecting), { threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  }, [watchId]);

  return (
    <div
      aria-hidden={!show}
      className={`fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 p-3 backdrop-blur transition-transform duration-300 sm:hidden ${show ? "translate-y-0" : "translate-y-full"}`}
    >
      {children}
    </div>
  );
}
