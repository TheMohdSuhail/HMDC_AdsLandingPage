import "server-only";
import { adminDb } from "@/lib/firebase/admin";
import { COL } from "@/lib/firestore/collections";

export interface Totals {
  pageViews: number;
  uniqueVisitors: number;
  viewContents: number;
  whatsappClicks: number;
  redirectFailures: number;
}

export const EMPTY_TOTALS: Totals = { pageViews: 0, uniqueVisitors: 0, viewContents: 0, whatsappClicks: 0, redirectFailures: 0 };

/** All-time totals per campaign or number, summed across counter shards. */
export async function readTotals(kind: "campaign" | "number"): Promise<Map<string, Totals>> {
  const snap = await adminDb().collection(COL.analyticsTotals).where("kind", "==", kind).get();
  const out = new Map<string, Totals>();
  for (const d of snap.docs) {
    const key = d.get("key") as string;
    const t = out.get(key) ?? { ...EMPTY_TOTALS };
    for (const f of Object.keys(EMPTY_TOTALS) as (keyof Totals)[]) t[f] += Number(d.get(f) ?? 0);
    out.set(key, t);
  }
  return out;
}
