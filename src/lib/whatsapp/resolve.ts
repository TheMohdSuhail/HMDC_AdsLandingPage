import type { Campaign, Settings, WhatsAppNumber } from "@/types";
import { isDeliverableDigits } from "./phone";

/**
 * Pure number-selection logic. It never touches the database: the caller
 * loads the latest campaign, numbers and settings from Firestore on every
 * request and passes them in, so an assignment change in the dashboard takes
 * effect on the very next click.
 */

export type ResolveReason =
  | "campaign_assigned"
  | "no_campaign_param"
  | "unknown_campaign"
  | "campaign_inactive_fallback"
  | "assigned_unavailable_fallback";

export type ResolveFailure =
  | "CAMPAIGN_INACTIVE"
  | "ASSIGNED_NUMBER_UNAVAILABLE"
  | "DEFAULT_NUMBER_MISSING";

export type ResolveResult =
  | {
      ok: true;
      number: WhatsAppNumber;
      campaign: Campaign | null;
      reason: ResolveReason;
      message: string;
    }
  | { ok: false; code: ResolveFailure; campaign: Campaign | null };

export interface ResolveInput {
  /** True when ?campaign= was present and non-empty. */
  slugProvided: boolean;
  /** The campaign the slug points to, or null if it does not exist. */
  campaign: Campaign | null;
  /** Numbers referenced by the campaign / settings, keyed by id. Missing = deleted. */
  numbers: Map<string, WhatsAppNumber>;
  settings: Settings;
}

export function isUsableNumber(n: WhatsAppNumber | undefined | null): n is WhatsAppNumber {
  return !!n && n.isActive === true && isDeliverableDigits(n.phoneNumber);
}

function pickMessage(campaign: Campaign | null, number: WhatsAppNumber, settings: Settings): string {
  // An ended campaign's own message ("I came from the Diwali ad") is not reused.
  const campaignMessage = campaign?.isActive ? campaign.whatsappMessage?.trim() : "";
  return (
    campaignMessage ||
    number.defaultMessage?.trim() ||
    settings.siteConfiguration.defaultWhatsappMessage?.trim() ||
    ""
  );
}

function defaultNumber(input: ResolveInput): WhatsAppNumber | null {
  const id = input.settings.defaultNumberId;
  if (!id) return null;
  const n = input.numbers.get(id);
  return isUsableNumber(n) ? n : null;
}

/** Fallback chosen by the campaign's own policy (or the global one via "inherit"). */
function campaignFallback(input: ResolveInput, campaign: Campaign): WhatsAppNumber | null {
  let policy = campaign.fallbackPolicy;
  if (policy === "inherit") {
    policy = input.settings.siteConfiguration.defaultCampaignFallback === "default_number" ? "default_number" : "none";
  }
  if (policy === "default_number") return defaultNumber(input);
  if (policy === "specific_number") {
    const id = campaign.fallbackNumberId;
    const n = id ? input.numbers.get(id) : undefined;
    return isUsableNumber(n) ? n : null;
  }
  return null;
}

export function resolveDestination(input: ResolveInput): ResolveResult {
  const { campaign, settings } = input;

  const ok = (number: WhatsAppNumber, reason: ResolveReason, c: Campaign | null): ResolveResult => ({
    ok: true,
    number,
    campaign: c,
    reason,
    message: pickMessage(c, number, settings),
  });

  // 2 & 3: no campaign parameter, or a slug that does not exist → default number.
  if (!input.slugProvided || !campaign) {
    const def = defaultNumber(input);
    if (!def) return { ok: false, code: "DEFAULT_NUMBER_MISSING", campaign: null };
    return ok(def, input.slugProvided ? "unknown_campaign" : "no_campaign_param", null);
  }

  // 4: inactive campaign → inactive page unless a fallback is explicitly configured.
  if (!campaign.isActive) {
    const fb = campaignFallback(input, campaign);
    if (fb) return ok(fb, "campaign_inactive_fallback", campaign);
    return { ok: false, code: "CAMPAIGN_INACTIVE", campaign };
  }

  // 1: active campaign with a usable assigned number.
  const assigned = campaign.assignedNumberId ? input.numbers.get(campaign.assignedNumberId) : undefined;
  if (isUsableNumber(assigned)) return ok(assigned, "campaign_assigned", campaign);

  // 5 & 7: assigned number disabled, deleted, missing or invalid → explicit fallback only.
  const fb = campaignFallback(input, campaign);
  if (fb) return ok(fb, "assigned_unavailable_fallback", campaign);
  return { ok: false, code: "ASSIGNED_NUMBER_UNAVAILABLE", campaign };
}

/** Number IDs the resolver may need, so the caller can fetch exactly those. */
export function numberIdsToLoad(campaign: Campaign | null, settings: Settings): string[] {
  const ids = new Set<string>();
  if (settings.defaultNumberId) ids.add(settings.defaultNumberId);
  if (campaign?.assignedNumberId) ids.add(campaign.assignedNumberId);
  if (campaign?.fallbackNumberId) ids.add(campaign.fallbackNumberId);
  return [...ids];
}

/** https://wa.me/<digits>?text=<encoded> */
export function buildWhatsAppUrl(digits: string, message: string): string {
  if (!isDeliverableDigits(digits)) throw new Error("Refusing to build a WhatsApp URL for an invalid number");
  const base = `https://wa.me/${digits}`;
  const text = message.trim();
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}
