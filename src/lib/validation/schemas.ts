import { z } from "zod";
import {
  CLIENT_EVENT_TYPES,
  DISTRIBUTION_MODES,
  FALLBACK_POLICIES,
  GLOBAL_FALLBACKS,
  ROLES,
} from "@/types";

/** Strip control characters (keeps newlines/tabs) and trim. */
export function cleanText(value: string): string {
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim();
}

const text = (max: number) => z.string().max(max * 2).transform(cleanText).pipe(z.string().max(max));
const requiredText = (max: number, label: string) =>
  z.string().transform(cleanText).pipe(z.string().min(1, `${label} is required`).max(max, `${label} is too long`));

export const SLUG_REGEX = /^[a-z0-9](?:[a-z0-9-_]{0,58}[a-z0-9])?$/;
export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(SLUG_REGEX, "Use 1–60 lowercase letters, numbers, hyphens or underscores");

export const hexColor = z
  .string()
  .trim()
  .regex(/^(#[0-9a-fA-F]{6})?$/, "Use a hex colour like #245B45");

const ALLOWED_IMAGE_HOSTS = new Set(["firebasestorage.googleapis.com", "storage.googleapis.com"]);
/** Uploaded images (Firebase Storage) or bundled /public assets only. */
export const imageUrl = z
  .string()
  .trim()
  .max(2048)
  .refine((v) => {
    if (v === "") return true;
    if (/^\/[A-Za-z0-9/_.-]+$/.test(v) && !v.includes("..")) return true;
    try {
      const u = new URL(v);
      return u.protocol === "https:" && ALLOWED_IMAGE_HOSTS.has(u.hostname);
    } catch {
      return false;
    }
  }, "Upload the image from the dashboard, or use a /public path");

export const metaPixelId = z
  .string()
  .trim()
  .regex(/^(\d{10,20})?$/, "A Meta Pixel ID is 10–20 digits");
export const gaMeasurementId = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^(G-[A-Z0-9]{4,16})?$/, "A GA4 Measurement ID looks like G-XXXXXXXXXX");

const docId = z.string().trim().regex(/^[A-Za-z0-9_-]{1,128}$/, "Invalid id");
const countryCode = z.string().trim().toUpperCase().regex(/^([A-Z]{2})?$/, "Use a 2-letter country code like IN");

// ---------------------------------------------------------------- numbers
export const numberCreateSchema = z
  .object({
    label: requiredText(80, "Label"),
    description: text(500).default(""),
    phoneNumber: z.string().trim().min(1, "Phone number is required").max(32),
    countryCode: countryCode.default(""),
    defaultMessage: text(1000).default(""),
    internalNotes: text(2000).default(""),
    isActive: z.boolean().default(true),
  })
  .strict();
export const numberUpdateSchema = numberCreateSchema.partial().strict();
export type NumberCreateInput = z.infer<typeof numberCreateSchema>;
export type NumberUpdateInput = z.infer<typeof numberUpdateSchema>;

// -------------------------------------------------------------- campaigns
export const themeSchema = z
  .object({
    backgroundColor: hexColor.optional(),
    headingColor: hexColor.optional(),
    ctaColor: hexColor.optional(),
  })
  .strict();

export const campaignCreateSchema = z
  .object({
    name: requiredText(120, "Campaign name"),
    slug: slugSchema,
    assignedNumberId: docId.nullable().default(null),
    heading: text(150).default(""),
    description: text(600).default(""),
    ctaText: text(40).default(""),
    whatsappMessage: text(1000).default(""),
    doctorImageUrl: imageUrl.default(""),
    logoUrl: imageUrl.default(""),
    heroImageUrl: imageUrl.default(""),
    themeConfiguration: themeSchema.default({}),
    metaPixelId: metaPixelId.default(""),
    googleAnalyticsId: gaMeasurementId.default(""),
    isActive: z.boolean().default(true),
    fallbackPolicy: z.enum(FALLBACK_POLICIES).default("inherit"),
    fallbackNumberId: docId.nullable().default(null),
    distribution: z
      .object({ mode: z.enum(DISTRIBUTION_MODES) })
      .strict()
      .default({ mode: "single" })
      .refine((d) => d.mode === "single", "Only single-number distribution is enabled in this version"),
  })
  .strict()
  .refine((c) => c.fallbackPolicy !== "specific_number" || !!c.fallbackNumberId, {
    message: "Choose the fallback number for the 'specific number' policy",
    path: ["fallbackNumberId"],
  });
export const campaignUpdateSchema = z
  .object({
    name: requiredText(120, "Campaign name"),
    slug: slugSchema,
    assignedNumberId: docId.nullable(),
    heading: text(150),
    description: text(600),
    ctaText: text(40),
    whatsappMessage: text(1000),
    doctorImageUrl: imageUrl,
    logoUrl: imageUrl,
    heroImageUrl: imageUrl,
    themeConfiguration: themeSchema,
    metaPixelId,
    googleAnalyticsId: gaMeasurementId,
    isActive: z.boolean(),
    fallbackPolicy: z.enum(FALLBACK_POLICIES),
    fallbackNumberId: docId.nullable(),
  })
  .partial()
  .strict();
export type CampaignCreateInput = z.infer<typeof campaignCreateSchema>;
export type CampaignUpdateInput = z.infer<typeof campaignUpdateSchema>;

// --------------------------------------------------------------- settings
const trustItem = z.object({ title: requiredText(80, "Title"), text: text(300) }).strict();
const navLink = z
  .object({
    label: requiredText(40, "Label"),
    href: z
      .string()
      .trim()
      .max(500)
      .refine((v) => v.startsWith("/") || /^https:\/\//.test(v), "Use https:// or a /path"),
  })
  .strict();
const optionalHttpsUrl = z
  .string()
  .trim()
  .max(500)
  .refine((v) => v === "" || /^https:\/\/[^\s]+$/.test(v), "Use a full https:// URL");

export const siteConfigurationSchema = z
  .object({
    doctorName: text(80),
    brandName: text(80),
    doctorImageUrl: imageUrl,
    logoUrl: imageUrl,
    heroImageUrl: imageUrl,
    defaultHeading: text(150),
    defaultDescription: text(600),
    defaultCtaText: text(40),
    supportingText: text(300),
    defaultWhatsappMessage: text(1000),
    trustItems: z.array(trustItem).max(8),
    navLinks: z.array(navLink).max(6),
    theme: z
      .object({
        primary: hexColor,
        dark: hexColor,
        accent: hexColor,
        background: hexColor,
        cta: hexColor,
        heading: hexColor,
      })
      .partial()
      .strict(),
    footer: z
      .object({
        text: text(400),
        contactEmail: z.union([z.literal(""), z.email().max(200)]),
        contactPhoneDisplay: text(40),
        address: text(300),
        copyright: text(150),
      })
      .partial()
      .strict(),
    privacyPolicyUrl: optionalHttpsUrl,
    termsUrl: optionalHttpsUrl,
    privacyPolicyText: text(20000),
    termsText: text(20000),
    defaultCampaignFallback: z.enum(GLOBAL_FALLBACKS),
  })
  .partial()
  .strict();

export const settingsUpdateSchema = z
  .object({
    defaultNumberId: docId.nullable(),
    globalMetaPixelId: metaPixelId,
    globalGoogleAnalyticsId: gaMeasurementId,
    analyticsEnabled: z.boolean(),
    pixelEnabled: z.boolean(),
    siteConfiguration: siteConfigurationSchema,
    consentConfiguration: z
      .object({ mode: z.enum(["none", "banner"]), bannerText: text(400) })
      .partial()
      .strict(),
  })
  .partial()
  .strict();
export type SettingsUpdateInput = z.infer<typeof settingsUpdateSchema>;

// ---------------------------------------------------------------- tracking
const attr = z.string().max(500).transform((v) => cleanText(v).slice(0, 200));
export const attributionSchema = z
  .object({
    utmSource: attr.default(""),
    utmMedium: attr.default(""),
    utmCampaign: attr.default(""),
    utmContent: attr.default(""),
    utmTerm: attr.default(""),
    fbclid: attr.default(""),
  })
  .strip();

export const sessionIdSchema = z.string().regex(/^[A-Za-z0-9-]{8,64}$/);

export const trackEventSchema = z
  .object({
    eventId: z.uuid(),
    eventType: z.enum(CLIENT_EVENT_TYPES),
    campaignSlug: z.string().max(80).default(""),
    sessionId: sessionIdSchema,
    attribution: attributionSchema.default({
      utmSource: "",
      utmMedium: "",
      utmCampaign: "",
      utmContent: "",
      utmTerm: "",
      fbclid: "",
    }),
    referrer: z.string().max(1000).transform((v) => cleanText(v).slice(0, 500)).default(""),
  })
  .strict();
export type TrackEventInput = z.infer<typeof trackEventSchema>;

/**
 * Query string accepted by the redirect endpoint. Unknown keys (for example an
 * attacker-supplied "phone" or "to") are stripped and never used.
 */
export const redirectQuerySchema = z
  .object({
    campaign: z.string().max(80).default(""),
    sid: z.string().max(64).optional(),
    cid: z.uuid().optional(),
    utm_source: attr.optional(),
    utm_medium: attr.optional(),
    utm_campaign: attr.optional(),
    utm_content: attr.optional(),
    utm_term: attr.optional(),
    fbclid: attr.optional(),
  })
  .strip();

// ------------------------------------------------------------- admin users
export const adminUserCreateSchema = z
  .object({
    email: z.email().max(200).transform((v) => v.toLowerCase()),
    role: z.enum(ROLES),
  })
  .strict();
export const adminUserUpdateSchema = z
  .object({ role: z.enum(ROLES), isActive: z.boolean() })
  .partial()
  .strict();

// ---------------------------------------------------------------- analytics
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD");
export const analyticsQuerySchema = z
  .object({
    from: isoDate,
    to: isoDate,
    campaignId: docId.optional(),
    numberId: docId.optional(),
  })
  .strip()
  .refine((q) => q.from <= q.to, { message: "'from' must be on or before 'to'", path: ["from"] });

export const exportQuerySchema = z
  .object({
    type: z.enum(["campaign", "number", "daily", "overall"]),
    from: isoDate,
    to: isoDate,
  })
  .strip()
  .refine((q) => q.from <= q.to, { message: "'from' must be on or before 'to'", path: ["from"] });

/** Normalise a slug from a public URL without throwing. Returns "" if unusable. */
export function safeSlug(value: string | null | undefined): string {
  if (!value) return "";
  const v = value.trim().toLowerCase();
  return SLUG_REGEX.test(v) ? v : "";
}
