import "server-only";
import { io } from "next/cache";
import { SITE_IMAGES } from "@/lib/site-images";
import { safeSlug } from "@/lib/validation/schemas";
import { getSettings } from "@/services/settings";
import type { Campaign, PublicLandingConfig, Settings } from "@/types";
import { getCampaignBySlug } from "./index";

/**
 * Builds the landing-page configuration. Deliberately contains no phone
 * number, number id, notes or fallback details — the destination is resolved
 * only inside the redirect endpoint.
 */
export function buildPublicConfig(campaign: Campaign | null, settings: Settings, slugProvided: boolean): PublicLandingConfig {
  const site = settings.siteConfiguration;
  const c = campaign;
  const status: PublicLandingConfig["status"] = !slugProvided ? "default" : !c ? "not_found" : c.isActive ? "active" : "inactive";
  // An inactive or unknown campaign shows the global content, never its own.
  const use = status === "active" ? c : null;
  const pick = (v: string | undefined, fallback: string) => (v && v.trim() ? v : fallback);

  const pixelId = pick(use?.metaPixelId, settings.globalMetaPixelId);
  const gaId = pick(use?.googleAnalyticsId, settings.globalGoogleAnalyticsId);

  return {
    status,
    campaignSlug: c?.slug ?? null,
    // Only where a number is set up, so visitors are never sent to the "unavailable" page unasked.
    autoOpenWhatsApp: status === "active" ? !!c?.assignedNumberId : status === "default" && !!settings.defaultNumberId,
    heading: pick(use?.heading, site.defaultHeading),
    description: pick(use?.description, site.defaultDescription),
    ctaText: pick(use?.ctaText, site.defaultCtaText),
    supportingText: site.supportingText,
    doctorName: site.doctorName,
    brandName: site.brandName,
    doctorImageUrl: SITE_IMAGES.doctor,
    logoUrl: SITE_IMAGES.logo,
    heroImageUrl: SITE_IMAGES.hero,
    theme: {
      background: pick(use?.themeConfiguration.backgroundColor, site.theme.background),
      heading: pick(use?.themeConfiguration.headingColor, site.theme.heading),
      cta: pick(use?.themeConfiguration.ctaColor, site.theme.cta),
      primary: site.theme.primary,
      dark: site.theme.dark,
      accent: site.theme.accent,
    },
    trustItems: site.trustItems,
    navLinks: site.navLinks,
    footer: site.footer,
    privacyPolicyUrl: site.privacyPolicyUrl || "/privacy",
    termsUrl: site.termsUrl || "/terms",
    tracking: {
      pixelEnabled: settings.pixelEnabled && !!pixelId,
      pixelId: settings.pixelEnabled ? pixelId : "",
      gaEnabled: settings.analyticsEnabled && !!gaId,
      gaId: settings.analyticsEnabled ? gaId : "",
      consent: settings.consentConfiguration,
    },
  };
}

export async function loadPublicConfig(rawSlug: string | null | undefined): Promise<PublicLandingConfig> {
  // Firestore reads (and the SDK's internal random ids) happen per request, never in the static shell.
  await io();
  const slugProvided = !!rawSlug && rawSlug.trim() !== "";
  const slug = safeSlug(rawSlug);
  const [settings, campaign] = await Promise.all([getSettings(), slug ? getCampaignBySlug(slug) : Promise.resolve(null)]);
  return buildPublicConfig(campaign, settings, slugProvided);
}
