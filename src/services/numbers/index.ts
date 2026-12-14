import "server-only";
import { FieldValue, type Transaction } from "firebase-admin/firestore";
import type { AdminContext } from "@/lib/auth/guard";
import { adminDb } from "@/lib/firebase/admin";
import { COL, SETTINGS_DOC } from "@/lib/firestore/collections";
import { bool, str, strOrNull, ts } from "@/lib/firestore/convert";
import { errors } from "@/lib/http/errors";
import type { NumberCreateInput, NumberUpdateInput } from "@/lib/validation/schemas";
import { normalizePhone } from "@/lib/whatsapp/phone";
import { audit } from "@/services/audit";
import { readTotals } from "@/services/tracking/totals";
import type { WhatsAppNumber } from "@/types";

export function numberFromDoc(id: string, d: FirebaseFirestore.DocumentData): WhatsAppNumber {
  return {
    id,
    label: str(d.label),
    description: str(d.description),
    phoneNumber: str(d.phoneNumber),
    countryCode: str(d.countryCode),
    isActive: bool(d.isActive, false),
    defaultMessage: str(d.defaultMessage),
    internalNotes: str(d.internalNotes),
    createdAt: ts(d.createdAt),
    updatedAt: ts(d.updatedAt),
    createdBy: strOrNull(d.createdBy),
    updatedBy: strOrNull(d.updatedBy),
  };
}

const col = () => adminDb().collection(COL.numbers);

export async function getNumbersByIds(ids: string[]): Promise<Map<string, WhatsAppNumber>> {
  const map = new Map<string, WhatsAppNumber>();
  if (!ids.length) return map;
  const snaps = await adminDb().getAll(...ids.map((id) => col().doc(id)));
  for (const s of snaps) if (s.exists) map.set(s.id, numberFromDoc(s.id, s.data()!));
  return map;
}

export async function getNumber(id: string): Promise<WhatsAppNumber | null> {
  const s = await col().doc(id).get();
  return s.exists ? numberFromDoc(s.id, s.data()!) : null;
}

export interface AssignedCampaignRef {
  id: string;
  name: string;
  slug: string;
  isActive: boolean;
  relation: "assigned" | "fallback";
}

export async function campaignsUsingNumber(id: string, tx?: Transaction): Promise<AssignedCampaignRef[]> {
  const campaigns = adminDb().collection(COL.campaigns);
  const q1 = campaigns.where("assignedNumberId", "==", id);
  const q2 = campaigns.where("fallbackNumberId", "==", id);
  const [a, b] = tx ? await Promise.all([tx.get(q1), tx.get(q2)]) : await Promise.all([q1.get(), q2.get()]);
  const out: AssignedCampaignRef[] = [];
  for (const d of a.docs)
    out.push({ id: d.id, name: str(d.get("name")), slug: str(d.get("slug")), isActive: d.get("isActive") === true, relation: "assigned" });
  for (const d of b.docs)
    out.push({ id: d.id, name: str(d.get("name")), slug: str(d.get("slug")), isActive: d.get("isActive") === true, relation: "fallback" });
  return out;
}

export interface NumberListItem extends WhatsAppNumber {
  isDefault: boolean;
  assignedCampaigns: { id: string; name: string; slug: string; isActive: boolean }[];
  totalVisits: number;
  totalClicks: number;
}

export async function listNumbers(): Promise<NumberListItem[]> {
  const db = adminDb();
  const [numbersSnap, campaignsSnap, settingsSnap, totals] = await Promise.all([
    col().orderBy("createdAt", "desc").get(),
    db.collection(COL.campaigns).select("name", "slug", "isActive", "assignedNumberId").get(),
    db.collection(COL.settings).doc(SETTINGS_DOC).get(),
    readTotals("number"),
  ]);
  const defaultId = settingsSnap.get("defaultNumberId") ?? null;
  const byNumber = new Map<string, NumberListItem["assignedCampaigns"]>();
  for (const c of campaignsSnap.docs) {
    const nid = c.get("assignedNumberId");
    if (!nid) continue;
    const arr = byNumber.get(nid) ?? [];
    arr.push({ id: c.id, name: str(c.get("name")), slug: str(c.get("slug")), isActive: c.get("isActive") === true });
    byNumber.set(nid, arr);
  }
  return numbersSnap.docs.map((d) => {
    const n = numberFromDoc(d.id, d.data());
    const t = totals.get(d.id);
    return {
      ...n,
      isDefault: n.id === defaultId,
      assignedCampaigns: byNumber.get(n.id) ?? [],
      totalVisits: t?.pageViews ?? 0,
      totalClicks: t?.whatsappClicks ?? 0,
    };
  });
}

async function assertPhoneUnique(tx: Transaction, digits: string, exceptId?: string) {
  const dup = await tx.get(col().where("phoneNumber", "==", digits).limit(2));
  if (dup.docs.some((d) => d.id !== exceptId)) {
    throw errors.conflict("DUPLICATE_NUMBER", "This WhatsApp number already exists.");
  }
}

export async function createNumber(input: NumberCreateInput, admin: AdminContext): Promise<WhatsAppNumber> {
  const phone = normalizePhone(input.phoneNumber, input.countryCode);
  if (!phone) throw errors.badRequest("Enter a valid international phone number (e.g. +91 98765 43210).", [{ path: "phoneNumber", message: "Invalid phone number" }]);
  const db = adminDb();
  const ref = col().doc();
  await db.runTransaction(async (tx) => {
    await assertPhoneUnique(tx, phone.digits);
    tx.create(ref, {
      label: input.label,
      description: input.description,
      phoneNumber: phone.digits,
      countryCode: phone.countryCode,
      isActive: input.isActive,
      defaultMessage: input.defaultMessage,
      internalNotes: input.internalNotes,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
      createdBy: admin.uid,
      updatedBy: admin.uid,
    });
  });
  await audit(admin, "number.create", ref.id, { phoneNumber: phone.digits });
  return (await getNumber(ref.id))!;
}

export interface MutationWarning {
  code: string;
  message: string;
}

export async function updateNumber(
  id: string,
  input: NumberUpdateInput,
  admin: AdminContext,
): Promise<{ number: WhatsAppNumber; warnings: MutationWarning[] }> {
  const db = adminDb();
  const ref = col().doc(id);
  const warnings: MutationWarning[] = [];
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw errors.notFound("WhatsApp number");
    const current = numberFromDoc(id, snap.data()!);
    const patch: Record<string, unknown> = { updatedAt: FieldValue.serverTimestamp(), updatedBy: admin.uid };

    if (input.phoneNumber !== undefined || input.countryCode !== undefined) {
      const phone = normalizePhone(input.phoneNumber ?? current.phoneNumber, input.countryCode ?? current.countryCode);
      if (!phone) throw errors.badRequest("Enter a valid international phone number.", [{ path: "phoneNumber", message: "Invalid phone number" }]);
      await assertPhoneUnique(tx, phone.digits, id);
      patch.phoneNumber = phone.digits;
      patch.countryCode = phone.countryCode;
    }
    for (const k of ["label", "description", "defaultMessage", "internalNotes", "isActive"] as const) {
      if (input[k] !== undefined) patch[k] = input[k];
    }

    if (input.isActive === false && current.isActive) {
      const [using, settings] = await Promise.all([
        campaignsUsingNumber(id, tx),
        tx.get(db.collection(COL.settings).doc(SETTINGS_DOC)),
      ]);
      const active = using.filter((c) => c.isActive && c.relation === "assigned");
      if (active.length) {
        warnings.push({
          code: "ACTIVE_CAMPAIGNS_AFFECTED",
          message: `${active.length} active campaign(s) use this number. Their visitors will now go to each campaign's fallback (or see the unavailable page): ${active.map((c) => c.slug).join(", ")}.`,
        });
      }
      if (settings.get("defaultNumberId") === id) {
        warnings.push({
          code: "DEFAULT_NUMBER_DISABLED",
          message: "This is the default number. Visitors without a valid campaign will see the unavailable page until you set a new default.",
        });
      }
    }
    tx.update(ref, patch);
  });
  await audit(admin, "number.update", id, { keys: Object.keys(input) });
  return { number: (await getNumber(id))!, warnings };
}

export interface DeleteOptions {
  /** Move every campaign that uses this number to another active number. */
  reassignTo?: string;
  /** Explicitly unassign: campaigns keep running on their fallback policy. */
  force?: boolean;
}

/**
 * Deletion protection: a number that campaigns rely on is only deleted after
 * the admin either reassigns them or explicitly confirms unassignment. The
 * default number cannot be deleted until another default is chosen.
 */
export async function deleteNumber(id: string, opts: DeleteOptions, admin: AdminContext) {
  const db = adminDb();
  const ref = col().doc(id);
  const result = await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw errors.notFound("WhatsApp number");
    const settingsRef = db.collection(COL.settings).doc(SETTINGS_DOC);
    const [using, settings] = await Promise.all([campaignsUsingNumber(id, tx), tx.get(settingsRef)]);
    const isDefault = settings.get("defaultNumberId") === id;

    let target: FirebaseFirestore.DocumentSnapshot | null = null;
    if (opts.reassignTo) {
      if (opts.reassignTo === id) throw errors.badRequest("Choose a different number to reassign to.");
      target = await tx.get(col().doc(opts.reassignTo));
      if (!target.exists) throw errors.badRequest("The replacement number does not exist.");
      if (target.get("isActive") !== true) throw errors.badRequest("The replacement number must be active.");
    }

    if (isDefault && !target) {
      throw errors.conflict(
        "DEFAULT_NUMBER",
        "This is the default number. Choose a replacement number (it will become the new default) or set another default first.",
        { affectedCampaigns: using },
      );
    }
    if (using.length && !target && !opts.force) {
      throw errors.conflict(
        "NUMBER_IN_USE",
        `This number is used by ${using.length} campaign(s). Reassign them or confirm unassignment.`,
        { affectedCampaigns: using },
      );
    }

    for (const c of using) {
      const cref = db.collection(COL.campaigns).doc(c.id);
      const field = c.relation === "assigned" ? "assignedNumberId" : "fallbackNumberId";
      const patch: Record<string, unknown> = {
        [field]: target ? target.id : null,
        updatedAt: FieldValue.serverTimestamp(),
        updatedBy: admin.uid,
      };
      // A campaign whose specific fallback disappears reverts to the global behaviour.
      if (field === "fallbackNumberId" && !target) patch.fallbackPolicy = "inherit";
      tx.update(cref, patch);
    }
    if (isDefault && target) {
      tx.set(settingsRef, { defaultNumberId: target.id, updatedAt: FieldValue.serverTimestamp(), updatedBy: admin.uid }, { merge: true });
    }
    tx.delete(ref);
    return { affectedCampaigns: using, reassignedTo: target?.id ?? null, defaultChanged: isDefault };
  });
  await audit(admin, "number.delete", id, result);
  return result;
}
