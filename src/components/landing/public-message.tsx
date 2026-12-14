import Link from "next/link";
import { WhatsAppCta } from "./whatsapp-cta";

interface Props {
  title: string;
  message: string;
  ctaHref?: string;
  ctaText?: string;
  retry?: boolean;
}

/** Friendly full-page message for visitors. Never shows internal error details. */
export function PublicMessage({ title, message, ctaHref, ctaText, retry }: Props) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-cream px-5">
      <div className="w-full max-w-md rounded-3xl border border-line bg-white p-8 text-center shadow-sm">
        <p className="font-display text-sm font-semibold tracking-[0.2em] text-gold uppercase">Herbal Maza</p>
        <h1 className="mt-3 font-display text-2xl font-semibold text-forest">{title}</h1>
        <p className="mt-3 text-muted">{message}</p>
        <div className="mt-6 flex flex-col items-center gap-3">
          {ctaHref && ctaText && <WhatsAppCta href={ctaHref} label={ctaText} color="#25D366" campaignSlug="" />}
          {retry && (
            <Link href="/" className="rounded-full bg-forest px-6 py-3 font-medium text-white">
              Try again
            </Link>
          )}
          <a href="https://herbalmaza.com/" className="text-sm text-primary underline-offset-4 hover:underline">
            Visit herbalmaza.com
          </a>
        </div>
      </div>
    </main>
  );
}
