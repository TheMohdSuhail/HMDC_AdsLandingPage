import { randomUUID } from "node:crypto";
import { unstable_rethrow } from "next/navigation";
import { NextResponse, type NextRequest } from "next/server";
import { clientIp } from "@/lib/http/respond";
import { logError, logWarn } from "@/lib/http/log";
import { limits, rateLimit } from "@/lib/rate-limit";
import { redirectQuerySchema, sessionIdSchema } from "@/lib/validation/schemas";
import { buildWhatsAppUrl, type ResolveResult } from "@/lib/whatsapp/resolve";
import { resolveLive } from "@/services/campaigns/resolve-live";
import { recordEvent, type RecordEventInput } from "@/services/tracking";

const TRACKING_TIMEOUT_MS = 1500;

function redirect(url: string | URL) {
  return NextResponse.redirect(url, {
    status: 302,
    headers: {
      "Cache-Control": "no-store, max-age=0",
      "X-Robots-Tag": "noindex, nofollow",
      "Referrer-Policy": "no-referrer",
    },
  });
}

function unavailable(request: NextRequest, reason: string, slug: string) {
  const url = new URL("/unavailable", request.nextUrl.origin);
  url.searchParams.set("reason", reason);
  if (slug) url.searchParams.set("campaign", slug);
  return redirect(url);
}

/** Analytics never delays the redirect by more than the timeout, and never breaks it. */
async function trackSafely(input: RecordEventInput) {
  try {
    await Promise.race([
      recordEvent(input),
      new Promise((resolve) => setTimeout(resolve, TRACKING_TIMEOUT_MS)),
    ]);
  } catch (err) {
    logError("redirect.tracking", err);
  }
}

/**
 * GET /api/public/whatsapp-redirect?campaign=december01
 *
 * Reads the latest campaign → number assignment from Firestore, validates
 * both, applies the fallback policy, records the click and 302-redirects to
 * wa.me. The destination never comes from the request: phone-like query
 * parameters are stripped by the schema and ignored.
 */
export async function GET(request: NextRequest) {
  const parsed = redirectQuerySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams.entries()));
  const q = parsed.success ? parsed.data : { campaign: "" as string };
  const slug = (q.campaign ?? "").trim().toLowerCase().slice(0, 80);

  const rl = rateLimit(`redirect:${clientIp(request)}`, limits.redirectPerMinute(), 60_000);
  if (!rl.allowed) {
    logWarn("redirect", "rate limited");
    return unavailable(request, "busy", slug);
  }

  let result: ResolveResult;
  try {
    result = await resolveLive(slug);
  } catch (err) {
    unstable_rethrow(err);
    logError("redirect.resolve", err);
    return unavailable(request, "error", slug);
  }

  const data = parsed.success ? parsed.data : null;
  const base: Omit<RecordEventInput, "eventType" | "numberId"> = {
    eventId: data?.cid ?? randomUUID(),
    campaignId: result.campaign?.id ?? null,
    campaignSlug: result.campaign?.slug ?? "",
    sessionId: data?.sid && sessionIdSchema.safeParse(data.sid).success ? data.sid : `anon-${randomUUID()}`,
    attribution: {
      utmSource: data?.utm_source ?? "",
      utmMedium: data?.utm_medium ?? "",
      utmCampaign: data?.utm_campaign ?? "",
      utmContent: data?.utm_content ?? "",
      utmTerm: data?.utm_term ?? "",
      fbclid: data?.fbclid ?? "",
    },
    referrer: request.headers.get("referer")?.slice(0, 500) ?? "",
    userAgent: request.headers.get("user-agent") ?? "",
  };

  if (!result.ok) {
    await trackSafely({ ...base, eventType: "RedirectFailed", numberId: null });
    return unavailable(request, result.code === "CAMPAIGN_INACTIVE" ? "inactive" : "unavailable", slug);
  }

  let target: string;
  try {
    target = buildWhatsAppUrl(result.number.phoneNumber, result.message);
  } catch (err) {
    logError("redirect.build", err);
    await trackSafely({ ...base, eventType: "RedirectFailed", numberId: result.number.id });
    return unavailable(request, "unavailable", slug);
  }

  await trackSafely({ ...base, eventType: "WhatsAppClick", numberId: result.number.id });
  return redirect(target);
}
