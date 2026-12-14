import type { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/auth/guard";
import { errors } from "@/lib/http/errors";
import { fail } from "@/lib/http/respond";
import { daysBetween, maxRangeDays } from "@/lib/utils/dates";
import { exportQuerySchema } from "@/lib/validation/schemas";
import { buildExport } from "@/services/tracking/export";
import { audit } from "@/services/audit";

/** GET /api/admin/export?type=campaign|number|daily|overall&from=&to= → CSV download */
export async function GET(request: NextRequest) {
  try {
    const admin = await requireAdmin(request, "export");
    const q = exportQuerySchema.parse(Object.fromEntries(request.nextUrl.searchParams.entries()));
    if (daysBetween(q.from, q.to, maxRangeDays() + 1).length > maxRangeDays()) {
      throw errors.badRequest(`Choose a range of ${maxRangeDays()} days or less.`);
    }
    const { csv, filename } = await buildExport(q.type, q.from, q.to);
    await audit(admin, "analytics.export", q.type, q);
    return new Response(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    return fail(err, "api.admin.export");
  }
}
