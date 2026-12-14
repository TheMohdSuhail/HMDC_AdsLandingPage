import type { Settings, SiteConfiguration } from "@/types";
import { SITE_IMAGES } from "@/lib/site-images";

/**
 * Starting content, editable from Landing Page Settings, except the images,
 * which are hard-coded in src/lib/site-images.ts.
 */
export const DEFAULT_SITE: SiteConfiguration = {
  doctorName: "Dr. Yunus Malik",
  brandName: "Herbal Maza",
  doctorImageUrl: SITE_IMAGES.doctor,
  logoUrl: SITE_IMAGES.logo,
  heroImageUrl: SITE_IMAGES.hero,
  defaultHeading: "Your Wellness Journey Starts Here",
  defaultDescription:
    "Connect with our team for personalized wellness guidance and product-related assistance.",
  defaultCtaText: "Chat With Us on WhatsApp",
  supportingText: "Tap the button to open WhatsApp and message our team directly.",
  defaultWhatsappMessage: "Hello, I would like to know more about Herbal Maza products.",
  trustItems: [],
  navLinks: [{ label: "Website", href: "https://herbalmaza.com/" }],
  theme: {
    primary: "#245B45",
    dark: "#173D32",
    accent: "#C6A66B",
    background: "#F8F6EF",
    cta: "#25D366",
    heading: "#173D32",
  },
  footer: {
    text: "Herbal Maza — wellness guidance and product assistance from the team of Dr. Yunus Malik.",
    contactEmail: "",
    contactPhoneDisplay: "",
    address: "",
    copyright: "Herbal Maza. All rights reserved.",
  },
  privacyPolicyUrl: "",
  termsUrl: "",
  privacyPolicyText: "",
  termsText: "",
  defaultCampaignFallback: "default_number",
};

export const DEFAULT_SETTINGS: Settings = {
  defaultNumberId: null,
  globalMetaPixelId: process.env.NEXT_PUBLIC_DEFAULT_META_PIXEL_ID ?? "",
  globalGoogleAnalyticsId: process.env.NEXT_PUBLIC_DEFAULT_GA_ID ?? "",
  analyticsEnabled: false,
  pixelEnabled: false,
  siteConfiguration: DEFAULT_SITE,
  consentConfiguration: {
    mode: "banner",
    bannerText:
      "We use cookies to measure our ads and improve this page. You can accept or decline analytics cookies.",
  },
  updatedAt: null,
  updatedBy: null,
};
