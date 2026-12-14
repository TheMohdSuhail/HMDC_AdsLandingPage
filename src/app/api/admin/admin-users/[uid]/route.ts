import type { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/auth/guard";
import { fail, ok, readJson } from "@/lib/http/respond";
import { adminUserUpdateSchema } from "@/lib/validation/schemas";
import { updateAdminUser } from "@/services/admin-users";

type Ctx = { params: Promise<{ uid: string }> };

export async function PATCH(request: NextRequest, { params }: Ctx) {
  try {
    const admin = await requireAdmin(request, "manage_admins");
    const { uid } = await params;
    const input = adminUserUpdateSchema.parse(await readJson(request));
    return ok(await updateAdminUser(uid, input, admin));
  } catch (err) {
    return fail(err, "api.admin.users.update");
  }
}
