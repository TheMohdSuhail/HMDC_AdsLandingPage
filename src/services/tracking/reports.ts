import "server-only";
import { adminDb } from "@/lib/firebase/admin";
import { COL } from "@/lib/firestore/collections";
import { str } from "@/lib/firestore/convert";
import { daysBetween } from "@/lib/utils/dates";

export interface Metrics {
  pageViews: number;
  uniqueVisitors: number;
  viewContents: number;
  whatsappClicks: number;
  redirectFailures: number;
  /** CTA click conversion rate in percent (clicks ÷ page views × 100). */
  ctaConversionRate: number;
}

export interface AnalyticsReport {
  from: string;
  to: string;
  totals: Metrics;
  daily: ({ date: string } & Metrics)[];
  byCampaign: ({ campaignId: string; name: string; slug: string } & Metrics)[];
  byNumber: ({ numberId: string; label: string; phoneNumber: string } & Metrics)[];
  sources: { source: string; pageViews: number }[];
}

type Raw = Omit<Metrics, "ctaConversionRate">;
const empty = (): Raw => ({ pageViews: 0, uniqueVisitors: 0, viewContents: 0, whatsappClicks: 0, redirectFailures: 0 });
const FIELDS = Object.keys(empty()) as (keyof Raw)[];

export function withRate(r: Raw): Metrics {
  return {
    ...r,
    ctaConversionRate: r.pageViews ? Math.round((r.whatsappClicks / r.pageViews) * 10000) / 100 : 0,
  };
}

function add(target: Raw, doc: FirebaseFirestore.DocumentData) {
  for (const f of FIELDS) target[f] += Number(doc[f] ?? 0);
}

export interface ReportQuery {
  from: string;
  to: string;
  campaignId?: string;
  numberId?: string;
}

/** Aggregates the pre-computed analytics_daily shards — one query, no raw-event scans. */
export async function getAnalyticsReport(q: ReportQuery): Promise<AnalyticsReport> {
  const db = adminDb();
  let query: FirebaseFirestore.Query = db.collection(COL.analyticsDaily);
  if (q.campaignId) query = query.where("campaignId", "==", q.campaignId);
  if (q.numberId) query = query.where("numberId", "==", q.numberId);
  query = query.where("date", ">=", q.from).where("date", "<=", q.to);

  const [snap, campaignsSnap, numbersSnap] = await Promise.all([
    query.get(),
    db.collection(COL.campaigns).select("name", "slug").get(),
    db.collection(COL.numbers).select("label", "phoneNumber").get(),
  ]);

  const totals = empty();
  const daily = new Map<string, Raw>(daysBetween(q.from, q.to).map((d) => [d, empty()]));
  const byCampaign = new Map<string, Raw>();
  const byNumber = new Map<string, Raw>();
  const sources = new Map<string, number>();

  for (const d of snap.docs) {
    const data = d.data();
    add(totals, data);
    const day = daily.get(data.date) ?? empty();
    add(day, data);
    daily.set(data.date, day);
    const c = byCampaign.get(data.campaignId) ?? empty();
    add(c, data);
    byCampaign.set(data.campaignId, c);
    const n = byNumber.get(data.numberId) ?? empty();
    add(n, data);
    byNumber.set(data.numberId, n);
    for (const [k, v] of Object.entries((data.sources ?? {}) as Record<string, number>)) {
      sources.set(k, (sources.get(k) ?? 0) + Number(v || 0));
    }
  }

  const campaignNames = new Map(campaignsSnap.docs.map((d) => [d.id, { name: str(d.get("name")), slug: str(d.get("slug")) }]));
  const numberNames = new Map(numbersSnap.docs.map((d) => [d.id, { label: str(d.get("label")), phoneNumber: str(d.get("phoneNumber")) }]));

  return {
    from: q.from,
    to: q.to,
    totals: withRate(totals),
    daily: [...daily.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, r]) => ({ date, ...withRate(r) })),
    byCampaign: [...byCampaign.entries()]
      .map(([campaignId, r]) => ({
        campaignId,
        name: campaignId === "none" ? "No campaign (default page)" : campaignNames.get(campaignId)?.name ?? "Deleted campaign",
        slug: campaignNames.get(campaignId)?.slug ?? "",
        ...withRate(r),
      }))
      .sort((a, b) => b.pageViews - a.pageViews),
    byNumber: [...byNumber.entries()]
      .map(([numberId, r]) => ({
        numberId,
        label: numberId === "none" ? "No number resolved" : numberNames.get(numberId)?.label ?? "Deleted number",
        phoneNumber: numberNames.get(numberId)?.phoneNumber ?? "",
        ...withRate(r),
      }))
      .sort((a, b) => b.whatsappClicks - a.whatsappClicks),
    sources: [...sources.entries()].map(([source, pageViews]) => ({ source, pageViews })).sort((a, b) => b.pageViews - a.pageViews),
  };
}

export async function getOverviewCounts() {
  const db = adminDb();
  const numbers = db.collection(COL.numbers);
  const campaigns = db.collection(COL.campaigns);
  const [n, na, c, ca] = await Promise.all([
    numbers.count().get(),
    numbers.where("isActive", "==", true).count().get(),
    campaigns.count().get(),
    campaigns.where("isActive", "==", true).count().get(),
  ]);
  const totalNumbers = n.data().count;
  const activeNumbers = na.data().count;
  const totalCampaigns = c.data().count;
  const activeCampaigns = ca.data().count;
  return {
    totalNumbers,
    activeNumbers,
    inactiveNumbers: totalNumbers - activeNumbers,
    totalCampaigns,
    activeCampaigns,
    inactiveCampaigns: totalCampaigns - activeCampaigns,
  };
}
