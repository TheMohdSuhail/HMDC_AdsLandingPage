import type { NextRequest } from "next/server";
import { errors } from "@/lib/http/errors";
import { clientIp, fail, ok, readJson } from "@/lib/http/respond";
import { limits, rateLimit } from "@/lib/rate-limit";
import { trackEventSchema } from "@/lib/validation/schemas";
import { resolveLive } from "@/services/campaigns/resolve-live";
import { recordEvent } from "@/services/tracking";

/**
 * POST /api/public/track — PageView / ViewContent from the landing page.
 * The browser sends only the slug; campaign and number ids are resolved on the
 * server. WhatsApp clicks cannot be reported through this endpoint.
 */
export async function POST(request: NextRequest) {
  try {
    const rl = rateLimit(`track:${clientIp(request)}`, limits.trackPerMinute(), 60_000);
    if (!rl.allowed) throw errors.rateLimited(rl.retryAfterSeconds);
    const body = trackEventSchema.parse(await readJson(request, 8 * 1024));

    const resolved = await resolveLive(body.campaignSlug);
    const result = await recordEvent({
      eventId: body.eventId,
      eventType: body.eventType,
      campaignId: resolved.campaign?.id ?? null,
      campaignSlug: resolved.campaign?.slug ?? "",
      numberId: resolved.ok ? resolved.number.id : null,
      sessionId: body.sessionId,
      attribution: body.attribution,
      referrer: body.referrer,
      userAgent: request.headers.get("user-agent") ?? "",
    });
    return ok(result, { status: result.recorded ? 201 : 200 });
  } catch (err) {
    return fail(err, "api.public.track");
  }
}
