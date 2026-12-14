import { DEFAULT_SETTINGS } from "@/services/settings/defaults";
import type { Campaign, Settings, WhatsAppNumber } from "@/types";

export function num(id: string, phoneNumber: string, over: Partial<WhatsAppNumber> = {}): WhatsAppNumber {
  return {
    id,
    label: id,
    description: "",
    phoneNumber,
    countryCode: "IN",
    isActive: true,
    defaultMessage: "",
    internalNotes: "secret note",
    createdAt: null,
    updatedAt: null,
    createdBy: null,
    updatedBy: null,
    ...over,
  };
}

export function camp(id: string, over: Partial<Campaign> = {}): Campaign {
  return {
    id,
    name: id,
    slug: id,
    assignedNumberId: null,
    heading: "",
    description: "",
    ctaText: "",
    whatsappMessage: "",
    doctorImageUrl: "",
    logoUrl: "",
    heroImageUrl: "",
    themeConfiguration: {},
    metaPixelId: "",
    googleAnalyticsId: "",
    isActive: true,
    fallbackPolicy: "inherit",
    fallbackNumberId: null,
    distribution: { mode: "single" },
    createdAt: null,
    updatedAt: null,
    createdBy: null,
    updatedBy: null,
    ...over,
  };
}

export function settings(over: Partial<Settings> = {}, fallback: "default_number" | "none" = "default_number"): Settings {
  return {
    ...DEFAULT_SETTINGS,
    ...over,
    siteConfiguration: { ...DEFAULT_SETTINGS.siteConfiguration, defaultCampaignFallback: fallback, ...(over.siteConfiguration ?? {}) },
  };
}

export const A = "919876543210";
export const B = "919999999999";
export const D = "918888888888";
