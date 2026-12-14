import "server-only";
import { toCsv } from "@/lib/utils/csv";
import { getAnalyticsReport } from "./reports";

export type ExportType = "campaign" | "number" | "daily" | "overall";

const METRIC_HEADERS = ["Page Views", "Unique Visitors (est.)", "ViewContent", "WhatsApp CTA Clicks", "Redirect Failures", "CTA Click Conversion Rate %"];

export async function buildExport(type: ExportType, from: string, to: string): Promise<{ csv: string; filename: string }> {
  const r = await getAnalyticsReport({ from, to });
  const m = (x: { pageViews: number; uniqueVisitors: number; viewContents: number; whatsappClicks: number; redirectFailures: number; ctaConversionRate: number }) => [
    x.pageViews,
    x.uniqueVisitors,
    x.viewContents,
    x.whatsappClicks,
    x.redirectFailures,
    x.ctaConversionRate,
  ];
  const filename = `herbalmaza-${type}-${from}-to-${to}.csv`;
  switch (type) {
    case "campaign":
      return { filename, csv: toCsv(["Campaign", "Slug", "Campaign ID", ...METRIC_HEADERS], r.byCampaign.map((c) => [c.name, c.slug, c.campaignId, ...m(c)])) };
    case "number":
      return { filename, csv: toCsv(["Label", "Phone Number", "Number ID", ...METRIC_HEADERS], r.byNumber.map((n) => [n.label, n.phoneNumber, n.numberId, ...m(n)])) };
    case "daily":
      return { filename, csv: toCsv(["Date", ...METRIC_HEADERS], r.daily.map((d) => [d.date, ...m(d)])) };
    case "overall":
      return {
        filename,
        csv: toCsv(
          ["From", "To", ...METRIC_HEADERS, "Note"],
          [[from, to, ...m(r.totals), "Conversion = WhatsApp CTA clicks ÷ page views. A click does not confirm a WhatsApp conversation."]],
        ),
      };
  }
}
