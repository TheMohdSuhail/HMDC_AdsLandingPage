import "server-only";
import { FieldValue, type Transaction } from "firebase-admin/firestore";
import type { AdminContext } from "@/lib/auth/guard";
import { adminDb } from "@/lib/firebase/admin";
import { COL } from "@/lib/firestore/collections";
import { bool, str, strOrNull, ts } from "@/lib/firestore/convert";
import { errors } from "@/lib/http/errors";
import type { CampaignCreateInput, CampaignUpdateInput } from "@/lib/validation/schemas";
import { audit } from "@/services/audit";
import { readTotals } from "@/services/tracking/totals";
import { FALLBACK_POLICIES, type Campaign, type FallbackPolicy } from "@/types";

export function campaignFromDoc(id: string, d: FirebaseFirestore.DocumentData): Campaign {
  const theme = (d.themeConfiguration ?? {}) as Campaign["themeConfiguration"];
  const policy = FALLBACK_POLICIES.includes(d.fallbackPolicy) ? (d.fallbackPolicy as FallbackPolicy) : "inherit";
  return {
    id,
    name: str(d.name),
    slug: str(d.slug),
    assignedNumberId: strOrNull(d.assignedNumberId),
    heading: str(d.heading),
    description: str(d.description),
    ctaText: str(d.ctaText),
    whatsappMessage: str(d.whatsappMessage),
    doctorImageUrl: str(d.doctorImageUrl),
    logoUrl: str(d.logoUrl),
    heroImageUrl: str(d.heroImageUrl),
    themeConfiguration: {
      backgroundColor: theme.backgroundColor || undefined,
      headingColor: theme.headingColor || undefined,
      ctaColor: theme.ctaColor || undefined,
    },
    metaPixelId: str(d.metaPixelId),
    googleAnalyticsId: str(d.googleAnalyticsId),
    isActive: bool(d.isActive, false),
    fallbackPolicy: policy,
    fallbackNumberId: strOrNull(d.fallbackNumberId),
    distribution: { mode: "single" },
    createdAt: ts(d.createdAt),
    updatedAt: ts(d.updatedAt),
    createdBy: strOrNull(d.createdBy),
    updatedBy: strOrNull(d.updatedBy),
  };
}

const col = () => adminDb().collection(COL.campaigns);
const slugCol = () => adminDb().collection(COL.campaignSlugs);

/** Latest campaign for a slug, read straight from Firestore (never cached). */
export async function getCampaignBySlug(slug: string): Promise<Campaign | null> {
  if (!slug) return null;
  const idx = await slugCol().doc(slug).get();
  const id = idx.get("campaignId");
  if (!idx.exists || typeof id !== "string") return null;
  const snap = await col().doc(id).get();
  return snap.exists ? campaignFromDoc(snap.id, snap.data()!) : null;
}

export async function getCampaign(id: string): Promise<Campaign | null> {
  const snap = await col().doc(id).get();
  return snap.exists ? campaignFromDoc(snap.id, snap.data()!) : null;
}

export interface CampaignListItem extends Campaign {
  assignedNumber: { id: string; label: string; phoneNumber: string; isActive: boolean } | null;
  totalVisits: number;
  totalClicks: number;
  conversionRate: number;
}

export async function listCampaigns(): Promise<CampaignListItem[]> {
  const db = adminDb();
  const [snap, numbersSnap, totals] = await Promise.all([
    col().orderBy("createdAt", "desc").get(),
    db.collection(COL.numbers).select("label", "phoneNumber", "isActive").get(),
    readTotals("campaign"),
  ]);
  const numbers = new Map(numbersSnap.docs.map((d) => [d.id, d]));
  return snap.docs.map((d) => {
    const c = campaignFromDoc(d.id, d.data());
    const n = c.assignedNumberId ? numbers.get(c.assignedNumberId) : undefined;
    const t = totals.get(c.id);
    const visits = t?.pageViews ?? 0;
    const clicks = t?.whatsappClicks ?? 0;
    return {
      ...c,
      assignedNumber: n
        ? { id: n.id, label: str(n.get("label")), phoneNumber: str(n.get("phoneNumber")), isActive: n.get("isActive") === true }
        : null,
      totalVisits: visits,
      totalClicks: clicks,
      conversionRate: visits ? Math.round((clicks / visits) * 10000) / 100 : 0,
    };
  });
}

export interface CampaignWarning {
  code: string;
  message: string;
}

async function checkNumberRefs(
  tx: Transaction,
  assignedNumberId: string | null | undefined,
  fallbackNumberId: string | null | undefined,
  warnings: CampaignWarning[],
) {
  const db = adminDb();
  if (assignedNumberId) {
    const n = await tx.get(db.collection(COL.numbers).doc(assignedNumberId));
    if (!n.exists) throw errors.badRequest("The assigned WhatsApp number does not exist.", [{ path: "assignedNumberId", message: "Not found" }]);
    if (n.get("isActive") !== true)
      warnings.push({ code: "ASSIGNED_NUMBER_INACTIVE", message: "The assigned number is inactive, so visitors will use the fallback until it is activated." });
  }
  if (fallbackNumberId) {
    const n = await tx.get(db.collection(COL.numbers).doc(fallbackNumberId));
    if (!n.exists) throw errors.badRequest("The fallback WhatsApp number does not exist.", [{ path: "fallbackNumberId", message: "Not found" }]);
  }
}

function slugTaken(slug: string) {
  return errors.conflict("DUPLICATE_SLUG", `The slug "${slug}" is already used by another campaign.`, [
    { path: "slug", message: "Slug already in use" },
  ]);
}

export async function createCampaign(input: CampaignCreateInput, admin: AdminContext) {
  const db = adminDb();
  const ref = col().doc();
  const warnings: CampaignWarning[] = [];
  await db.runTransaction(async (tx) => {
    const slugRef = slugCol().doc(input.slug);
    const existing = await tx.get(slugRef);
    if (existing.exists) throw slugTaken(input.slug);
    await checkNumberRefs(tx, input.assignedNumberId, input.fallbackNumberId, warnings);
    if (!input.assignedNumberId) warnings.push({ code: "NO_NUMBER_ASSIGNED", message: "No number is assigned yet; visitors will use the fallback policy." });
    tx.create(slugRef, { campaignId: ref.id, createdAt: FieldValue.serverTimestamp() });
    tx.create(ref, {
      ...input,
      distribution: { mode: "single" },
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
      createdBy: admin.uid,
      updatedBy: admin.uid,
    });
  });
  await audit(admin, "campaign.create", ref.id, { slug: input.slug, assignedNumberId: input.assignedNumberId });
  return { campaign: (await getCampaign(ref.id))!, warnings };
}

export async function updateCampaign(id: string, input: CampaignUpdateInput, admin: AdminContext) {
  const db = adminDb();
  const ref = col().doc(id);
  const warnings: CampaignWarning[] = [];
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw errors.notFound("Campaign");
    const current = campaignFromDoc(id, snap.data()!);

    const slugChanged = input.slug !== undefined && input.slug !== current.slug;
    if (slugChanged) {
      const taken = await tx.get(slugCol().doc(input.slug!));
      if (taken.exists && taken.get("campaignId") !== id) throw slugTaken(input.slug!);
    }
    const nextPolicy = input.fallbackPolicy ?? current.fallbackPolicy;
    const nextFallback = input.fallbackNumberId !== undefined ? input.fallbackNumberId : current.fallbackNumberId;
    if (nextPolicy === "specific_number" && !nextFallback) {
      throw errors.badRequest("Choose the fallback number for the 'specific number' policy.", [{ path: "fallbackNumberId", message: "Required" }]);
    }
    await checkNumberRefs(
      tx,
      input.assignedNumberId !== undefined ? input.assignedNumberId : undefined,
      input.fallbackNumberId !== undefined ? input.fallbackNumberId : undefined,
      warnings,
    );

    if (slugChanged) {
      tx.delete(slugCol().doc(current.slug));
      tx.set(slugCol().doc(input.slug!), { campaignId: id, createdAt: FieldValue.serverTimestamp() });
    }
    tx.update(ref, { ...input, updatedAt: FieldValue.serverTimestamp(), updatedBy: admin.uid });
  });
  await audit(admin, "campaign.update", id, { keys: Object.keys(input), assignedNumberId: input.assignedNumberId });
  return { campaign: (await getCampaign(id))!, warnings };
}

export async function deleteCampaign(id: string, admin: AdminContext) {
  const db = adminDb();
  await db.runTransaction(async (tx) => {
    const ref = col().doc(id);
    const snap = await tx.get(ref);
    if (!snap.exists) throw errors.notFound("Campaign");
    const slug = snap.get("slug");
    if (typeof slug === "string" && slug) {
      const idx = await tx.get(slugCol().doc(slug));
      if (idx.exists && idx.get("campaignId") === id) tx.delete(idx.ref);
    }
    tx.delete(ref);
  });
  await audit(admin, "campaign.delete", id);
}
