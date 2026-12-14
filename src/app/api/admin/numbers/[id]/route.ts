import type { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/auth/guard";
import { errors } from "@/lib/http/errors";
import { fail, ok, readJson } from "@/lib/http/respond";
import { numberUpdateSchema } from "@/lib/validation/schemas";
import { campaignsUsingNumber, deleteNumber, getNumber, updateNumber } from "@/services/numbers";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, { params }: Ctx) {
  try {
    await requireAdmin(request, "view");
    const { id } = await params;
    const number = await getNumber(id);
    if (!number) throw errors.notFound("WhatsApp number");
    return ok({ ...number, campaigns: await campaignsUsingNumber(id) });
  } catch (err) {
    return fail(err, "api.admin.numbers.get");
  }
}

export async function PATCH(request: NextRequest, { params }: Ctx) {
  try {
    const admin = await requireAdmin(request, "manage_numbers");
    const { id } = await params;
    const input = numberUpdateSchema.parse(await readJson(request));
    return ok(await updateNumber(id, input, admin));
  } catch (err) {
    return fail(err, "api.admin.numbers.update");
  }
}

/** DELETE /api/admin/numbers/:id?reassignTo=<numberId>  or  ?force=true */
export async function DELETE(request: NextRequest, { params }: Ctx) {
  try {
    const admin = await requireAdmin(request, "delete_numbers");
    const { id } = await params;
    const sp = request.nextUrl.searchParams;
    const reassignTo = sp.get("reassignTo") || undefined;
    if (reassignTo && !/^[A-Za-z0-9_-]{1,128}$/.test(reassignTo)) throw errors.badRequest("Invalid replacement number.");
    return ok(await deleteNumber(id, { reassignTo, force: sp.get("force") === "true" }, admin));
  } catch (err) {
    return fail(err, "api.admin.numbers.delete");
  }
}
