"use client";

import { useState } from "react";
import { DateRangePicker, initialRange } from "@/components/analytics/date-range";
import { CONVERSION_NOTE, DailyTable, PerformanceCharts, SourceChart, TrafficCharts } from "@/components/analytics/charts";
import { ErrorState, PageHeader, Spinner, StatCard } from "@/components/ui";
import { useApi } from "@/hooks/use-api";
import type { AnalyticsReport } from "@/services/tracking/reports";

interface Overview {
  counts: {
    totalNumbers: number;
    activeNumbers: number;
    inactiveNumbers: number;
    totalCampaigns: number;
    activeCampaigns: number;
    inactiveCampaigns: number;
  };
  report: AnalyticsReport;
}

export default function OverviewPage() {
  const [range, setRange] = useState(() => initialRange("last7"));
  const { data, error, loading, reload } = useApi<Overview>(`/api/admin/overview?from=${range.from}&to=${range.to}`);
  const n = (v: number) => v.toLocaleString("en-IN");

  return (
    <>
      <PageHeader title="Overview" description={`${range.from} → ${range.to}`} actions={<DateRangePicker value={range} onChange={setRange} />} />
      {error && <ErrorState message={error} onRetry={reload} />}
      {loading && !data && <Spinner />}
      {data && (
        <div className={loading ? "space-y-6 opacity-60 transition" : "space-y-6"}>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
            <StatCard label="Total numbers" value={n(data.counts.totalNumbers)} />
            <StatCard label="Active numbers" value={n(data.counts.activeNumbers)} />
            <StatCard label="Inactive numbers" value={n(data.counts.inactiveNumbers)} />
            <StatCard label="Total campaigns" value={n(data.counts.totalCampaigns)} />
            <StatCard label="Active campaigns" value={n(data.counts.activeCampaigns)} />
            <StatCard label="Inactive campaigns" value={n(data.counts.inactiveCampaigns)} />
            <StatCard label="Landing page visits" value={n(data.report.totals.pageViews)} />
            <StatCard label="Unique visitors" value={n(data.report.totals.uniqueVisitors)} hint="Best-effort estimate" />
            <StatCard label="WhatsApp CTA clicks" value={n(data.report.totals.whatsappClicks)} />
            <StatCard label="CTA click conversion" value={`${data.report.totals.ctaConversionRate}%`} hint="Clicks ÷ visits" />
          </div>
          <TrafficCharts report={data.report} />
          <PerformanceCharts report={data.report} />
          <div className="grid gap-4 lg:grid-cols-2">
            <SourceChart report={data.report} />
            <DailyTable report={data.report} />
          </div>
          <p className="text-xs text-muted">{CONVERSION_NOTE}</p>
        </div>
      )}
    </>
  );
}
