import type { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/auth/guard";
import { errors } from "@/lib/http/errors";
import { fail, ok, readJson } from "@/lib/http/respond";
import { campaignUpdateSchema } from "@/lib/validation/schemas";
import { deleteCampaign, getCampaign, updateCampaign } from "@/services/campaigns";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, { params }: Ctx) {
  try {
    await requireAdmin(request, "view");
    const { id } = await params;
    const campaign = await getCampaign(id);
    if (!campaign) throw errors.notFound("Campaign");
    return ok(campaign);
  } catch (err) {
    return fail(err, "api.admin.campaigns.get");
  }
}

export async function PATCH(request: NextRequest, { params }: Ctx) {
  try {
    const admin = await requireAdmin(request, "manage_campaigns");
    const { id } = await params;
    const input = campaignUpdateSchema.parse(await readJson(request));
    return ok(await updateCampaign(id, input, admin));
  } catch (err) {
    return fail(err, "api.admin.campaigns.update");
  }
}

export async function DELETE(request: NextRequest, { params }: Ctx) {
  try {
    const admin = await requireAdmin(request, "manage_campaigns");
    const { id } = await params;
    await deleteCampaign(id, admin);
    return ok({ deleted: true });
  } catch (err) {
    return fail(err, "api.admin.campaigns.delete");
  }
}
