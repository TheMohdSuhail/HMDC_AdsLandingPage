import "server-only";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import { COL } from "@/lib/firestore/collections";
import { sourceKey, deviceTypeFromUserAgent } from "@/lib/analytics/attribution";
import { dayKey } from "@/lib/utils/dates";
import type { Attribution, EventType } from "@/types";

export interface RecordEventInput {
  eventId: string;
  eventType: EventType;
  campaignId: string | null;
  campaignSlug: string;
  numberId: string | null;
  sessionId: string;
  attribution: Attribution;
  referrer: string;
  userAgent: string;
}

export type RecordEventResult = { recorded: true } | { recorded: false; reason: "duplicate" | "bot" };

function shardCount(): number {
  const n = Number.parseInt(process.env.ANALYTICS_COUNTER_SHARDS ?? "5", 10);
  return Number.isFinite(n) && n >= 1 && n <= 50 ? n : 5;
}

function retentionDays(): number {
  const n = Number.parseInt(process.env.ANALYTICS_EVENT_RETENTION_DAYS ?? "400", 10);
  return Number.isFinite(n) && n >= 30 ? n : 400;
}

const COUNTER_FIELD: Record<EventType, string> = {
  PageView: "pageViews",
  ViewContent: "viewContents",
  WhatsAppClick: "whatsappClicks",
  RedirectFailed: "redirectFailures",
};

/**
 * Record one analytics event and update the pre-aggregated counters.
 *
 * - Duplicate protection: the raw event uses eventId as its document id and is
 *   written with create(), in the same batch as the counter increments. A
 *   repeated eventId fails the whole batch, so counters cannot double-count.
 * - Counters are only incremented here, on the server; the browser can at most
 *   report one PageView/ViewContent per unique eventId, rate-limited per IP.
 * - Counters are sharded so busy campaigns do not hit Firestore's
 *   per-document write limit.
 */
export async function recordEvent(input: RecordEventInput): Promise<RecordEventResult> {
  const device = deviceTypeFromUserAgent(input.userAgent);
  if (device === "bot") return { recorded: false, reason: "bot" };

  const db = adminDb();
  const now = new Date();
  const date = dayKey(now);
  const campaignKey = input.campaignId ?? "none";
  const numberKey = input.numberId ?? "none";
  const shard = Math.floor(Math.random() * shardCount());
  const counter = COUNTER_FIELD[input.eventType];
  const source = sourceKey(input.attribution.utmSource, input.referrer);

  const eventRef = db.collection(COL.analytics).doc(input.eventId);
  const dailyRef = db.collection(COL.analyticsDaily).doc(`${date}_${campaignKey}_${numberKey}_s${shard}`);
  const campaignTotalRef = db.collection(COL.analyticsTotals).doc(`campaign_${campaignKey}_s${shard}`);
  const numberTotalRef = db.collection(COL.analyticsTotals).doc(`number_${numberKey}_s${shard}`);

  const daily: Record<string, unknown> = {
    date,
    campaignId: campaignKey,
    numberId: numberKey,
    shard,
    [counter]: FieldValue.increment(1),
    updatedAt: FieldValue.serverTimestamp(),
  };
  // set(merge) deep-merges maps, so this increments only sources.<source>.
  if (input.eventType === "PageView") daily.sources = { [source]: FieldValue.increment(1) };

  const batch = db.batch();
  batch.create(eventRef, {
    campaignId: input.campaignId,
    campaignSlug: input.campaignSlug,
    numberId: input.numberId,
    eventType: input.eventType,
    visitorSessionId: input.sessionId,
    timestamp: FieldValue.serverTimestamp(),
    date,
    utmSource: input.attribution.utmSource,
    utmMedium: input.attribution.utmMedium,
    utmCampaign: input.attribution.utmCampaign,
    utmContent: input.attribution.utmContent,
    utmTerm: input.attribution.utmTerm,
    fbclid: input.attribution.fbclid,
    referrer: input.referrer,
    deviceType: device,
    // Optional Firestore TTL policy on this field keeps raw-event storage bounded.
    expireAt: Timestamp.fromMillis(now.getTime() + retentionDays() * 86_400_000),
  });
  batch.set(dailyRef, daily, { merge: true });
  batch.set(campaignTotalRef, { kind: "campaign", key: campaignKey, [counter]: FieldValue.increment(1) }, { merge: true });
  batch.set(numberTotalRef, { kind: "number", key: numberKey, [counter]: FieldValue.increment(1) }, { merge: true });

  try {
    await batch.commit();
  } catch (err) {
    if (isAlreadyExists(err)) return { recorded: false, reason: "duplicate" };
    throw err;
  }

  // Unique-visitor estimate: first PageView per session per campaign per day.
  if (input.eventType === "PageView") {
    const visitorRef = db.collection(COL.analyticsVisitors).doc(`${date}_${campaignKey}_${input.sessionId}`);
    try {
      const vb = db.batch();
      vb.create(visitorRef, { expireAt: Timestamp.fromMillis(now.getTime() + 3 * 86_400_000) });
      vb.set(dailyRef, { uniqueVisitors: FieldValue.increment(1) }, { merge: true });
      vb.set(campaignTotalRef, { uniqueVisitors: FieldValue.increment(1) }, { merge: true });
      vb.set(numberTotalRef, { uniqueVisitors: FieldValue.increment(1) }, { merge: true });
      await vb.commit();
    } catch (err) {
      if (!isAlreadyExists(err)) throw err;
    }
  }
  return { recorded: true };
}

function isAlreadyExists(err: unknown): boolean {
  const code = (err as { code?: unknown })?.code;
  return code === 6 || code === "already-exists" || /ALREADY_EXISTS/i.test(String((err as Error)?.message));
}
