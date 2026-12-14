import type { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/auth/guard";
import { fail, ok } from "@/lib/http/respond";

export async function GET(request: NextRequest) {
  try {
    return ok(await requireAdmin(request, "view"));
  } catch (err) {
    return fail(err, "api.admin.me");
  }
}
