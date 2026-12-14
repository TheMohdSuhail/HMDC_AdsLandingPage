import type { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/auth/guard";
import { fail, ok, readJson } from "@/lib/http/respond";
import { campaignCreateSchema } from "@/lib/validation/schemas";
import { createCampaign, listCampaigns } from "@/services/campaigns";

export async function GET(request: NextRequest) {
  try {
    await requireAdmin(request, "view");
    return ok(await listCampaigns());
  } catch (err) {
    return fail(err, "api.admin.campaigns.list");
  }
}

export async function POST(request: NextRequest) {
  try {
    const admin = await requireAdmin(request, "manage_campaigns");
    const input = campaignCreateSchema.parse(await readJson(request));
    return ok(await createCampaign(input, admin), { status: 201 });
  } catch (err) {
    return fail(err, "api.admin.campaigns.create");
  }
}
