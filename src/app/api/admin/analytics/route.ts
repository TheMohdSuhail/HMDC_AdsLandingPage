import type { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/auth/guard";
import { errors } from "@/lib/http/errors";
import { fail, ok } from "@/lib/http/respond";
import { daysBetween, maxRangeDays } from "@/lib/utils/dates";
import { analyticsQuerySchema } from "@/lib/validation/schemas";
import { getAnalyticsReport } from "@/services/tracking/reports";

/** GET /api/admin/analytics?from=YYYY-MM-DD&to=YYYY-MM-DD[&campaignId=][&numberId=] */
export async function GET(request: NextRequest) {
  try {
    await requireAdmin(request, "view");
    const q = analyticsQuerySchema.parse(Object.fromEntries(request.nextUrl.searchParams.entries()));
    if (daysBetween(q.from, q.to, maxRangeDays() + 1).length > maxRangeDays()) {
      throw errors.badRequest(`Choose a range of ${maxRangeDays()} days or less.`);
    }
    return ok(await getAnalyticsReport(q));
  } catch (err) {
    return fail(err, "api.admin.analytics");
  }
}
