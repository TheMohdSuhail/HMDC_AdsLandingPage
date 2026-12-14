import type { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/auth/guard";
import { errors } from "@/lib/http/errors";
import { fail, ok } from "@/lib/http/respond";
import { MAX_UPLOAD_BYTES, UPLOAD_KINDS, uploadBrandImage, type UploadKind } from "@/services/uploads";

/** POST /api/admin/uploads (multipart: file, kind) → { url } stored in Firebase Storage */
export async function POST(request: NextRequest) {
  try {
    const admin = await requireAdmin(request, "manage_campaigns");
    const declared = Number(request.headers.get("content-length") ?? "0");
    if (declared > MAX_UPLOAD_BYTES + 64 * 1024) throw errors.badRequest("Images must be 2 MB or smaller.");
    const form = await request.formData().catch(() => null);
    if (!form) throw errors.badRequest("Send the image as multipart form data.");
    const file = form.get("file");
    const kind = String(form.get("kind") ?? "product") as UploadKind;
    if (!UPLOAD_KINDS.includes(kind)) throw errors.badRequest("Unknown image type.");
    if (!(file instanceof File)) throw errors.badRequest("Choose an image to upload.");
    if (file.size > MAX_UPLOAD_BYTES) throw errors.badRequest("Images must be 2 MB or smaller.");
    const bytes = new Uint8Array(await file.arrayBuffer());
    return ok(await uploadBrandImage(bytes, file.type, kind, admin), { status: 201 });
  } catch (err) {
    return fail(err, "api.admin.uploads");
  }
}
