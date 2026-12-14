import type { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/auth/guard";
import { fail, ok, readJson } from "@/lib/http/respond";
import { adminUserCreateSchema } from "@/lib/validation/schemas";
import { createAdminUser, listAdminUsers } from "@/services/admin-users";

export async function GET(request: NextRequest) {
  try {
    await requireAdmin(request, "manage_admins");
    return ok(await listAdminUsers());
  } catch (err) {
    return fail(err, "api.admin.users.list");
  }
}

export async function POST(request: NextRequest) {
  try {
    const admin = await requireAdmin(request, "manage_admins");
    const input = adminUserCreateSchema.parse(await readJson(request));
    return ok(await createAdminUser(input.email, input.role, admin), { status: 201 });
  } catch (err) {
    return fail(err, "api.admin.users.create");
  }
}
