import "server-only";
import { FieldValue } from "firebase-admin/firestore";
import type { AdminContext } from "@/lib/auth/guard";
import { adminDb } from "@/lib/firebase/admin";
import { COL, SETTINGS_DOC } from "@/lib/firestore/collections";
import { bool, str, strOrNull, ts } from "@/lib/firestore/convert";
import { errors } from "@/lib/http/errors";
import type { SettingsUpdateInput } from "@/lib/validation/schemas";
import { audit } from "@/services/audit";
import type { Settings, SiteConfiguration } from "@/types";
import { DEFAULT_SETTINGS, DEFAULT_SITE } from "./defaults";

function mergeSite(raw: unknown): SiteConfiguration {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<SiteConfiguration>;
  return {
    ...DEFAULT_SITE,
    ...r,
    theme: { ...DEFAULT_SITE.theme, ...(r.theme ?? {}) },
    footer: { ...DEFAULT_SITE.footer, ...(r.footer ?? {}) },
    trustItems: Array.isArray(r.trustItems) ? r.trustItems : DEFAULT_SITE.trustItems,
    navLinks: Array.isArray(r.navLinks) ? r.navLinks : DEFAULT_SITE.navLinks,
    // An empty value in Firestore falls back to the bundled placeholder.
    doctorImageUrl: r.doctorImageUrl || DEFAULT_SITE.doctorImageUrl,
    logoUrl: r.logoUrl || DEFAULT_SITE.logoUrl,
  };
}

export function settingsFromDoc(data: FirebaseFirestore.DocumentData | undefined): Settings {
  if (!data) return { ...DEFAULT_SETTINGS };
  const consent = (data.consentConfiguration ?? {}) as Partial<Settings["consentConfiguration"]>;
  return {
    defaultNumberId: strOrNull(data.defaultNumberId),
    globalMetaPixelId: str(data.globalMetaPixelId, DEFAULT_SETTINGS.globalMetaPixelId),
    globalGoogleAnalyticsId: str(data.globalGoogleAnalyticsId, DEFAULT_SETTINGS.globalGoogleAnalyticsId),
    analyticsEnabled: bool(data.analyticsEnabled, false),
    pixelEnabled: bool(data.pixelEnabled, false),
    siteConfiguration: mergeSite(data.siteConfiguration),
    consentConfiguration: {
      mode: consent.mode === "none" ? "none" : "banner",
      bannerText: consent.bannerText || DEFAULT_SETTINGS.consentConfiguration.bannerText,
    },
    updatedAt: ts(data.updatedAt),
    updatedBy: strOrNull(data.updatedBy),
  };
}

const settingsRef = () => adminDb().collection(COL.settings).doc(SETTINGS_DOC);

/** Always reads Firestore — no caching, so changes apply on the next request. */
export async function getSettings(): Promise<Settings> {
  const snap = await settingsRef().get();
  return settingsFromDoc(snap.data());
}

export async function updateSettings(input: SettingsUpdateInput, admin: AdminContext): Promise<Settings> {
  const db = adminDb();
  await db.runTransaction(async (tx) => {
    const ref = settingsRef();
    const current = settingsFromDoc((await tx.get(ref)).data());

    if (input.defaultNumberId) {
      const n = await tx.get(db.collection(COL.numbers).doc(input.defaultNumberId));
      if (!n.exists) throw errors.badRequest("The selected default number does not exist.");
      if (n.data()!.isActive !== true) throw errors.badRequest("The default number must be active.");
    }

    const next: Record<string, unknown> = { updatedAt: FieldValue.serverTimestamp(), updatedBy: admin.uid };
    for (const key of [
      "defaultNumberId",
      "globalMetaPixelId",
      "globalGoogleAnalyticsId",
      "analyticsEnabled",
      "pixelEnabled",
    ] as const) {
      if (input[key] !== undefined) next[key] = input[key];
    }
    if (input.siteConfiguration) {
      const s = input.siteConfiguration;
      next.siteConfiguration = {
        ...current.siteConfiguration,
        ...s,
        theme: { ...current.siteConfiguration.theme, ...(s.theme ?? {}) },
        footer: { ...current.siteConfiguration.footer, ...(s.footer ?? {}) },
      };
    }
    if (input.consentConfiguration) {
      next.consentConfiguration = { ...current.consentConfiguration, ...input.consentConfiguration };
    }
    tx.set(ref, next, { merge: true });
  });
  await audit(admin, "settings.update", SETTINGS_DOC, { keys: Object.keys(input) });
  return getSettings();
}
