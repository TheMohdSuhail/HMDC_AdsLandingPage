import "server-only";
import { randomUUID } from "node:crypto";
import { getDownloadURL } from "firebase-admin/storage";
import type { AdminContext } from "@/lib/auth/guard";
import { adminStorage } from "@/lib/firebase/admin";
import { errors } from "@/lib/http/errors";
import { audit } from "@/services/audit";

export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024; // 2 MB

const TYPES = {
  "image/jpeg": { ext: "jpg", magic: (b: Uint8Array) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  "image/png": {
    ext: "png",
    magic: (b: Uint8Array) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47,
  },
  "image/webp": {
    ext: "webp",
    magic: (b: Uint8Array) =>
      String.fromCharCode(b[0]!, b[1]!, b[2]!, b[3]!) === "RIFF" && String.fromCharCode(b[8]!, b[9]!, b[10]!, b[11]!) === "WEBP",
  },
} as const;
type Mime = keyof typeof TYPES;

/** Checks declared type, size and the real file signature (not just the extension). SVG is refused. */
export function validateImage(bytes: Uint8Array, declaredType: string): { mime: Mime; ext: string } {
  if (bytes.byteLength === 0) throw errors.badRequest("The file is empty.");
  if (bytes.byteLength > MAX_UPLOAD_BYTES) throw errors.badRequest("Images must be 2 MB or smaller.");
  const spec = TYPES[declaredType as Mime];
  if (!spec) throw errors.badRequest("Upload a JPG, PNG or WebP image.");
  if (!spec.magic(bytes)) throw errors.badRequest("The file content does not match its image type.");
  return { mime: declaredType as Mime, ext: spec.ext };
}

export const UPLOAD_KINDS = ["doctor", "logo", "hero", "product"] as const;
export type UploadKind = (typeof UPLOAD_KINDS)[number];

export async function uploadBrandImage(bytes: Uint8Array, declaredType: string, kind: UploadKind, admin: AdminContext) {
  const { mime, ext } = validateImage(bytes, declaredType);
  const bucket = adminStorage().bucket();
  const path = `branding/${kind}/${randomUUID()}.${ext}`;
  const file = bucket.file(path);
  await file.save(Buffer.from(bytes), {
    contentType: mime,
    resumable: false,
    metadata: { cacheControl: "public, max-age=31536000, immutable", metadata: { uploadedBy: admin.uid } },
  });
  const url = await getDownloadURL(file);
  await audit(admin, "upload.image", path, { kind, bytes: bytes.byteLength });
  return { url, path };
}
