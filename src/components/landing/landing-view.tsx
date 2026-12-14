import Image from "next/image";
import type { CSSProperties } from "react";
import { MessageCircle, ShieldCheck, Leaf, Clock } from "lucide-react";
import type { Attribution, PublicLandingConfig } from "@/types";
import { AutoOpenWhatsApp } from "./auto-open-whatsapp";
import { TrackingManager } from "./tracking-manager";
import { StickyCta } from "./sticky-cta";
import { WhatsAppCta } from "./whatsapp-cta";

const TRUST_ICONS = [ShieldCheck, Leaf, MessageCircle, Clock];

function isSvg(src: string) {
  return src.toLowerCase().split("?")[0]!.endsWith(".svg");
}

interface Props {
  config: PublicLandingConfig;
  ctaHref: string;
  attribution: Attribution;
}

export function LandingView({ config, ctaHref, attribution }: Props) {
  const slug = config.campaignSlug ?? "";
  const year = new Date().getFullYear();
  const style = {
    "--bg": config.theme.background,
    "--heading": config.theme.heading,
    "--accent": config.theme.accent,
    "--dark": config.theme.dark,
  } as CSSProperties;

  return (
    <div style={style} className="min-h-dvh bg-[var(--bg)] pb-20 sm:pb-0">
      <header className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3 md:py-4">
        <Image
          src={config.logoUrl}
          alt={`${config.brandName} logo`}
          width={274}
          height={48}
          priority
          unoptimized={isSvg(config.logoUrl)}
          className="h-10 w-auto object-contain mix-blend-multiply sm:h-12"
        />
        {config.navLinks.length > 0 && (
          <nav aria-label="Main" className="hidden items-center gap-6 text-sm text-muted sm:flex">
            {config.navLinks.map((l) => (
              <a key={l.href} href={l.href} className="hover:text-forest" rel={l.href.startsWith("http") ? "noopener" : undefined}>
                {l.label}
              </a>
            ))}
          </nav>
        )}
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-9 px-5 pb-12 pt-2 md:grid-cols-[1.1fr_0.9fr] md:gap-14 md:pb-20 md:pt-10">
          <div className="hm-rise order-2 text-center md:order-1 md:text-left">
            <p className="mb-3 hidden items-center gap-2 rounded-full md:inline-flex border border-[var(--accent)]/50 bg-white/70 px-3 py-1 text-xs font-medium uppercase tracking-[0.14em] text-[var(--dark)]">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
              {config.doctorName} · {config.brandName}
            </p>
            <h1 className="font-display text-[1.95rem] leading-[1.15] font-semibold text-[var(--heading)] sm:text-5xl">
              {config.heading}
            </h1>
            <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-muted sm:text-lg md:mx-0">{config.description}</p>
            <div id="hero-cta" className="mt-6 flex flex-col items-center gap-3 md:mt-7 md:items-start">
              <WhatsAppCta href={ctaHref} label={config.ctaText} color={config.theme.cta} campaignSlug={slug} />
              {config.autoOpenWhatsApp && <AutoOpenWhatsApp href={ctaHref} campaignSlug={slug} />}
              {config.supportingText && <p className="text-sm text-muted">{config.supportingText}</p>}
            </div>
          </div>

          <div className="hm-rise-delay order-1 mx-auto w-full max-w-[10.5rem] sm:max-w-[15rem] md:order-2 md:max-w-sm">
            <div className="relative">
              <div className="absolute -inset-2 rounded-[1.6rem] border border-[var(--accent)]/60 md:-inset-3 md:rounded-[2rem]" aria-hidden="true" />
              <div className="relative overflow-hidden rounded-[1.2rem] bg-white md:rounded-[1.6rem] shadow-[0_30px_60px_-30px_rgba(23,61,50,0.55)]">
                <Image
                  src={config.doctorImageUrl}
                  alt={`Portrait of ${config.doctorName}`}
                  width={480}
                  height={576}
                  priority
                  sizes="(max-width: 640px) 11rem, (max-width: 768px) 15rem, 24rem"
                  unoptimized={isSvg(config.doctorImageUrl)}
                  className="aspect-[5/6] h-auto w-full object-cover object-top"
                />
              </div>
              <div className="absolute -bottom-3.5 left-1/2 w-max -translate-x-1/2 rounded-full bg-[var(--dark)] px-3 py-1 text-xs font-medium text-white shadow-lg md:-bottom-4 md:px-4 md:py-1.5 md:text-sm">
                {config.doctorName}
              </div>
            </div>
          </div>
        </section>

        {config.heroImageUrl && (
          <section className="mx-auto max-w-6xl px-5 pb-12">
            <Image
              src={config.heroImageUrl}
              alt={`${config.brandName}`}
              width={1200}
              height={600}
              loading="lazy"
              sizes="(max-width: 1200px) 100vw, 1200px"
              unoptimized={isSvg(config.heroImageUrl)}
              className="h-auto w-full rounded-3xl object-cover"
            />
          </section>
        )}

        {config.trustItems.length > 0 && (
          <section aria-label="About us" className="border-y border-line bg-white/60">
            <div className="mx-auto grid max-w-6xl gap-4 px-5 py-10 sm:grid-cols-2 lg:grid-cols-[repeat(auto-fit,minmax(15rem,1fr))]">
              {config.trustItems.map((t, i) => {
                const Icon = TRUST_ICONS[i % TRUST_ICONS.length]!;
                return (
                  <div key={`${t.title}-${i}`} className="rounded-2xl border border-line bg-white p-5">
                    <Icon className="h-6 w-6 text-[var(--accent)]" aria-hidden="true" />
                    <h2 className="mt-3 font-display text-lg font-semibold text-[var(--heading)]">{t.title}</h2>
                    {t.text && <p className="mt-1 text-sm leading-relaxed text-muted">{t.text}</p>}
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </main>

      <footer className="bg-[var(--dark)] text-white/85">
        <div className="mx-auto grid max-w-6xl gap-6 px-5 py-10 text-sm sm:grid-cols-2">
          <div>
            <p className="font-display text-xl font-semibold text-white">{config.brandName}</p>
            {config.footer.text && <p className="mt-2 max-w-md leading-relaxed">{config.footer.text}</p>}
          </div>
          <div className="space-y-1 sm:text-right">
            {config.footer.contactEmail && (
              <p>
                <a className="underline-offset-4 hover:underline" href={`mailto:${config.footer.contactEmail}`}>
                  {config.footer.contactEmail}
                </a>
              </p>
            )}
            {config.footer.contactPhoneDisplay && <p>{config.footer.contactPhoneDisplay}</p>}
            {config.footer.address && <p className="whitespace-pre-line">{config.footer.address}</p>}
            <p className="flex gap-4 pt-2 sm:justify-end">
              <a className="underline-offset-4 hover:underline" href={config.privacyPolicyUrl}>
                Privacy Policy
              </a>
              <a className="underline-offset-4 hover:underline" href={config.termsUrl}>
                Terms &amp; Conditions
              </a>
            </p>
          </div>
        </div>
        <div className="border-t border-white/10 py-4 text-center text-xs text-white/60">
          © {year} {config.footer.copyright}
        </div>
      </footer>

      <StickyCta watchId="hero-cta">
        <WhatsAppCta href={ctaHref} label={config.ctaText} color={config.theme.cta} campaignSlug={slug} variant="sticky" />
      </StickyCta>

      <TrackingManager tracking={config.tracking} campaignSlug={slug} attribution={attribution} />
    </div>
  );
}
