"use client";

import { Download } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { DateRangePicker, initialRange } from "@/components/analytics/date-range";
import { CONVERSION_NOTE, DailyTable, PerformanceCharts, SourceChart, TrafficCharts } from "@/components/analytics/charts";
import { Card, ErrorState, PageHeader, Select, Spinner, StatCard } from "@/components/ui";
import { useApi } from "@/hooks/use-api";
import type { AnalyticsReport } from "@/services/tracking/reports";
import type { CampaignListItem } from "@/services/campaigns";
import type { NumberListItem } from "@/services/numbers";

function Analytics() {
  const sp = useSearchParams();
  const [range, setRange] = useState(() => initialRange("last30"));
  const [campaignId, setCampaignId] = useState(sp.get("campaignId") ?? "");
  const [numberId, setNumberId] = useState(sp.get("numberId") ?? "");
  const qs = new URLSearchParams({ from: range.from, to: range.to });
  if (campaignId) qs.set("campaignId", campaignId);
  if (numberId) qs.set("numberId", numberId);
  const { data, error, loading, reload } = useApi<AnalyticsReport>(`/api/admin/analytics?${qs}`);
  const campaigns = useApi<CampaignListItem[]>("/api/admin/campaigns");
  const numbers = useApi<NumberListItem[]>("/api/admin/numbers");
  const exportHref = (type: string) => `/api/admin/export?type=${type}&from=${range.from}&to=${range.to}`;

  return (
    <>
      <PageHeader title="Analytics" description="Campaign-wise and number-wise landing page performance." actions={<DateRangePicker value={range} onChange={setRange} />} />
      <Card className="mb-6 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap gap-2">
          <Select aria-label="Filter by campaign" value={campaignId} onChange={(e) => setCampaignId(e.target.value)} className="w-auto">
            <option value="">All campaigns</option>
            <option value="none">No campaign (default page)</option>
            {campaigns.data?.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.slug})
              </option>
            ))}
          </Select>
          <Select aria-label="Filter by number" value={numberId} onChange={(e) => setNumberId(e.target.value)} className="w-auto">
            <option value="">All numbers</option>
            {numbers.data?.map((n) => (
              <option key={n.id} value={n.id}>
                {n.label}
              </option>
            ))}
          </Select>
        </div>
        <div className="flex flex-wrap gap-2">
          {[
            ["campaign", "Campaign CSV"],
            ["number", "Number CSV"],
            ["daily", "Daily CSV"],
            ["overall", "Overall CSV"],
          ].map(([t, l]) => (
            <a key={t} href={exportHref(t!)} className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-1.5 text-xs font-medium hover:border-botanical">
              <Download className="h-3.5 w-3.5" aria-hidden="true" /> {l}
            </a>
          ))}
        </div>
      </Card>

      {error && <ErrorState message={error} onRetry={reload} />}
      {loading && !data && <Spinner />}
      {data && (
        <div className={loading ? "space-y-6 opacity-60" : "space-y-6"}>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
            <StatCard label="Visits" value={data.totals.pageViews.toLocaleString("en-IN")} />
            <StatCard label="Unique (est.)" value={data.totals.uniqueVisitors.toLocaleString("en-IN")} />
            <StatCard label="WhatsApp CTA clicks" value={data.totals.whatsappClicks.toLocaleString("en-IN")} />
            <StatCard label="CTA click conversion" value={`${data.totals.ctaConversionRate}%`} />
            <StatCard label="Redirect failures" value={data.totals.redirectFailures.toLocaleString("en-IN")} hint="Inactive / unavailable" />
          </div>
          <TrafficCharts report={data} />
          <PerformanceCharts report={data} />
          <div className="grid gap-4 lg:grid-cols-2">
            <SourceChart report={data} />
            <DailyTable report={data} />
          </div>
          <BreakdownTable
            title="By campaign"
            rows={data.byCampaign.map((c) => ({ ...c, key: c.campaignId, sub: c.slug }))}
          />
          <BreakdownTable
            title="By WhatsApp number"
            rows={data.byNumber.map((n) => ({ ...n, key: n.numberId, name: n.label, sub: n.phoneNumber ? `+${n.phoneNumber}` : "" }))}
          />
          <p className="text-xs text-muted">{CONVERSION_NOTE}</p>
        </div>
      )}
    </>
  );
}

function BreakdownTable({
  title,
  rows,
}: {
  title: string;
  rows: { key: string; name: string; sub: string; pageViews: number; uniqueVisitors: number; whatsappClicks: number; ctaConversionRate: number }[];
}) {
  return (
    <Card className="overflow-x-auto p-0">
      <h3 className="px-5 pt-5 text-sm font-semibold text-forest">{title}</h3>
      {rows.length === 0 ? (
        <p className="px-5 py-8 text-sm text-muted">No data for this period.</p>
      ) : (
        <table className="mt-3 w-full min-w-[560px] text-sm">
          <thead className="bg-cream text-left text-xs uppercase tracking-wide text-muted">
            <tr>
              <th className="px-5 py-2">Name</th>
              <th className="px-3 py-2 text-right">Visits</th>
              <th className="px-3 py-2 text-right">Unique (est.)</th>
              <th className="px-3 py-2 text-right">Clicks</th>
              <th className="px-5 py-2 text-right">CTA rate</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key} className="border-t border-line">
                <td className="px-5 py-2">
                  <span className="font-medium">{r.name}</span>
                  {r.sub && <span className="ml-2 text-xs text-muted">{r.sub}</span>}
                </td>
                <td className="px-3 py-2 text-right tabular-nums">{r.pageViews}</td>
                <td className="px-3 py-2 text-right tabular-nums">{r.uniqueVisitors}</td>
                <td className="px-3 py-2 text-right tabular-nums">{r.whatsappClicks}</td>
                <td className="px-5 py-2 text-right tabular-nums">{r.ctaConversionRate}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Card>
  );
}

export default function AnalyticsPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <Analytics />
    </Suspense>
  );
}
