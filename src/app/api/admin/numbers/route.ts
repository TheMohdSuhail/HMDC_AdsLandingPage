import type { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/auth/guard";
import { fail, ok, readJson } from "@/lib/http/respond";
import { numberCreateSchema } from "@/lib/validation/schemas";
import { createNumber, listNumbers } from "@/services/numbers";

export async function GET(request: NextRequest) {
  try {
    await requireAdmin(request, "view");
    return ok(await listNumbers());
  } catch (err) {
    return fail(err, "api.admin.numbers.list");
  }
}

export async function POST(request: NextRequest) {
  try {
    const admin = await requireAdmin(request, "manage_numbers");
    const input = numberCreateSchema.parse(await readJson(request));
    return ok(await createNumber(input, admin), { status: 201 });
  } catch (err) {
    return fail(err, "api.admin.numbers.create");
  }
}
