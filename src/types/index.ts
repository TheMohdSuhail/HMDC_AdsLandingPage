// Shared domain types for the Herbal Maza WhatsApp landing page system.

export const ROLES = ["super_admin", "admin", "manager", "analyst"] as const;
export type Role = (typeof ROLES)[number];

/** Higher number = more privilege. */
export const ROLE_RANK: Record<Role, number> = {
  analyst: 1,
  manager: 2,
  admin: 3,
  super_admin: 4,
};

/**
 * What a campaign does when it is inactive, or when its assigned number is
 * missing, deleted or disabled.
 *  - inherit:         use the global "default campaign fallback" setting
 *  - default_number:  send the visitor to the global default number
 *  - specific_number: send the visitor to campaign.fallbackNumberId
 *  - none:            show the friendly unavailable / inactive page
 */
export const FALLBACK_POLICIES = ["inherit", "default_number", "specific_number", "none"] as const;
export type FallbackPolicy = (typeof FALLBACK_POLICIES)[number];

export const GLOBAL_FALLBACKS = ["default_number", "none"] as const;
export type GlobalFallback = (typeof GLOBAL_FALLBACKS)[number];

/**
 * Number-distribution strategy. Only "single" is enabled in v1; the others are
 * reserved so the data model does not need to change later.
 */
export const DISTRIBUTION_MODES = ["single", "round_robin", "weighted"] as const;
export type DistributionMode = (typeof DISTRIBUTION_MODES)[number];

export interface WhatsAppNumber {
  id: string;
  label: string;
  description: string;
  /** International digits only, e.g. 919876543210 */
  phoneNumber: string;
  /** ISO 3166-1 alpha-2, e.g. IN */
  countryCode: string;
  isActive: boolean;
  defaultMessage: string;
  internalNotes: string;
  createdAt: string | null;
  updatedAt: string | null;
  createdBy: string | null;
  updatedBy: string | null;
}

export interface ThemeConfiguration {
  backgroundColor?: string;
  headingColor?: string;
  ctaColor?: string;
}

export interface Campaign {
  id: string;
  name: string;
  slug: string;
  assignedNumberId: string | null;
  heading: string;
  description: string;
  ctaText: string;
  whatsappMessage: string;
  doctorImageUrl: string;
  logoUrl: string;
  heroImageUrl: string;
  themeConfiguration: ThemeConfiguration;
  metaPixelId: string;
  googleAnalyticsId: string;
  isActive: boolean;
  fallbackPolicy: FallbackPolicy;
  fallbackNumberId: string | null;
  distribution: { mode: DistributionMode };
  createdAt: string | null;
  updatedAt: string | null;
  createdBy: string | null;
  updatedBy: string | null;
}

export interface TrustItem {
  title: string;
  text: string;
}

export interface NavLink {
  label: string;
  href: string;
}

export interface SiteConfiguration {
  doctorName: string;
  brandName: string;
  doctorImageUrl: string;
  logoUrl: string;
  heroImageUrl: string;
  defaultHeading: string;
  defaultDescription: string;
  defaultCtaText: string;
  supportingText: string;
  defaultWhatsappMessage: string;
  trustItems: TrustItem[];
  navLinks: NavLink[];
  theme: {
    primary: string;
    dark: string;
    accent: string;
    background: string;
    cta: string;
    heading: string;
  };
  footer: {
    text: string;
    contactEmail: string;
    contactPhoneDisplay: string;
    address: string;
    copyright: string;
  };
  privacyPolicyUrl: string;
  termsUrl: string;
  privacyPolicyText: string;
  termsText: string;
  defaultCampaignFallback: GlobalFallback;
}

export interface ConsentConfiguration {
  /** none = load tracking immediately; banner = only after the visitor accepts */
  mode: "none" | "banner";
  bannerText: string;
}

export interface Settings {
  defaultNumberId: string | null;
  globalMetaPixelId: string;
  globalGoogleAnalyticsId: string;
  analyticsEnabled: boolean;
  pixelEnabled: boolean;
  siteConfiguration: SiteConfiguration;
  consentConfiguration: ConsentConfiguration;
  updatedAt: string | null;
  updatedBy: string | null;
}

export const EVENT_TYPES = ["PageView", "ViewContent", "WhatsAppClick", "RedirectFailed"] as const;
export type EventType = (typeof EVENT_TYPES)[number];

/** Events a browser may report itself. Clicks are only recorded by the server. */
export const CLIENT_EVENT_TYPES = ["PageView", "ViewContent"] as const;
export type ClientEventType = (typeof CLIENT_EVENT_TYPES)[number];

export interface Attribution {
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  utmContent: string;
  utmTerm: string;
  fbclid: string;
}

export interface AdminUser {
  uid: string;
  email: string;
  role: Role;
  isActive: boolean;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface DailyRow {
  date: string;
  campaignId: string;
  numberId: string;
  pageViews: number;
  uniqueVisitors: number;
  viewContents: number;
  whatsappClicks: number;
  redirectFailures: number;
  sources: Record<string, number>;
}

/** What the public landing page is allowed to know. Never contains a phone number. */
export interface PublicLandingConfig {
  status: "active" | "inactive" | "not_found" | "default";
  campaignSlug: string | null;
  /** Open WhatsApp automatically a few seconds after the page loads. */
  autoOpenWhatsApp: boolean;
  heading: string;
  description: string;
  ctaText: string;
  supportingText: string;
  doctorName: string;
  brandName: string;
  doctorImageUrl: string;
  logoUrl: string;
  heroImageUrl: string;
  theme: {
    background: string;
    heading: string;
    cta: string;
    primary: string;
    dark: string;
    accent: string;
  };
  trustItems: TrustItem[];
  navLinks: NavLink[];
  footer: SiteConfiguration["footer"];
  privacyPolicyUrl: string;
  termsUrl: string;
  tracking: {
    pixelEnabled: boolean;
    pixelId: string;
    gaEnabled: boolean;
    gaId: string;
    consent: ConsentConfiguration;
  };
}
