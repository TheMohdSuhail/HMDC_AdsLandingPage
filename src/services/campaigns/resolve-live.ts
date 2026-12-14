import "server-only";
import { numberIdsToLoad, resolveDestination, type ResolveResult } from "@/lib/whatsapp/resolve";
import { safeSlug } from "@/lib/validation/schemas";
import { getNumbersByIds } from "@/services/numbers";
import { getSettings } from "@/services/settings";
import { getCampaignBySlug } from "./index";

/**
 * Loads the latest campaign, settings and referenced numbers from Firestore
 * and runs the pure resolver. Called on every click — nothing is cached, so a
 * reassignment in the dashboard is used by the very next visitor.
 */
export async function resolveLive(rawSlug: string | null | undefined): Promise<ResolveResult> {
  const slugProvided = !!rawSlug && rawSlug.trim() !== "";
  const slug = safeSlug(rawSlug);
  const [settings, campaign] = await Promise.all([getSettings(), slug ? getCampaignBySlug(slug) : Promise.resolve(null)]);
  const numbers = await getNumbersByIds(numberIdsToLoad(campaign, settings));
  return resolveDestination({ slugProvided, campaign, numbers, settings });
}
