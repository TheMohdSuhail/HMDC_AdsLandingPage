import type { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/auth/guard";
import { fail, ok, readJson } from "@/lib/http/respond";
import { settingsUpdateSchema } from "@/lib/validation/schemas";
import { getSettings, updateSettings } from "@/services/settings";

export async function GET(request: NextRequest) {
  try {
    await requireAdmin(request, "view");
    return ok(await getSettings());
  } catch (err) {
    return fail(err, "api.admin.settings.get");
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const admin = await requireAdmin(request, "manage_settings");
    const input = settingsUpdateSchema.parse(await readJson(request, 128 * 1024));
    return ok(await updateSettings(input, admin));
  } catch (err) {
    return fail(err, "api.admin.settings.update");
  }
}
