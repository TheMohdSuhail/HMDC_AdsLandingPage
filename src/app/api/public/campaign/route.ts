import type { NextRequest } from "next/server";
import { errors } from "@/lib/http/errors";
import { clientIp, fail, ok } from "@/lib/http/respond";
import { limits, rateLimit } from "@/lib/rate-limit";
import { loadPublicConfig } from "@/services/campaigns/public";

/** GET /api/public/campaign?slug=campaign01 — safe landing-page config (no phone numbers). */
export async function GET(request: NextRequest) {
  try {
    const rl = rateLimit(`public:${clientIp(request)}`, limits.publicPerMinute(), 60_000);
    if (!rl.allowed) throw errors.rateLimited(rl.retryAfterSeconds);
    const slug = request.nextUrl.searchParams.get("slug") ?? request.nextUrl.searchParams.get("campaign");
    return ok(await loadPublicConfig(slug));
  } catch (err) {
    return fail(err, "api.public.campaign");
  }
}
