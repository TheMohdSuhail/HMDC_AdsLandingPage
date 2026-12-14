"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { AnalyticsReport } from "@/services/tracking/reports";
import { Card } from "@/components/ui";

const C = { forest: "#173D32", primary: "#245B45", botanical: "#6C9476", gold: "#C6A66B", wa: "#25D366", line: "#E4E0D3", muted: "#5D6B64" };
const PIE = [C.primary, C.gold, C.botanical, C.wa, C.forest, "#A9B8A0", "#8C6D3F", "#B9C8BE"];

function ChartCard({ title, children, empty }: { title: string; children: React.ReactNode; empty?: boolean }) {
  return (
    <Card>
      <h3 className="mb-3 text-sm font-semibold text-forest">{title}</h3>
      {empty ? <p className="py-16 text-center text-sm text-muted">No data for this period yet.</p> : <div className="h-64">{children}</div>}
    </Card>
  );
}

const shortDate = (d: string) => d.slice(5);
const axis = { tick: { fontSize: 11, fill: C.muted }, stroke: C.line };

export function TrafficCharts({ report }: { report: AnalyticsReport }) {
  const hasData = report.totals.pageViews + report.totals.whatsappClicks > 0;
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <ChartCard title="Landing Page Visits Over Time" empty={!hasData}>
        <ResponsiveContainer>
          <LineChart data={report.daily}>
            <CartesianGrid stroke={C.line} vertical={false} />
            <XAxis dataKey="date" tickFormatter={shortDate} {...axis} />
            <YAxis allowDecimals={false} {...axis} width={36} />
            <Tooltip />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <Line type="monotone" dataKey="pageViews" name="Visits" stroke={C.primary} strokeWidth={2} dot={false} />
            <Line type="monotone" dataKey="uniqueVisitors" name="Unique (est.)" stroke={C.gold} strokeWidth={2} dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </ChartCard>
      <ChartCard title="WhatsApp Clicks Over Time" empty={!hasData}>
        <ResponsiveContainer>
          <BarChart data={report.daily}>
            <CartesianGrid stroke={C.line} vertical={false} />
            <XAxis dataKey="date" tickFormatter={shortDate} {...axis} />
            <YAxis allowDecimals={false} {...axis} width={36} />
            <Tooltip />
            <Bar dataKey="whatsappClicks" name="WhatsApp CTA clicks" fill={C.wa} radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>
    </div>
  );
}

export function PerformanceCharts({ report }: { report: AnalyticsReport }) {
  const campaigns = report.byCampaign.slice(0, 10).map((c) => ({ name: c.slug || c.name, visits: c.pageViews, clicks: c.whatsappClicks }));
  const numbers = report.byNumber.slice(0, 10).map((n) => ({ name: n.label, visits: n.pageViews, clicks: n.whatsappClicks }));
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <ChartCard title="Campaign Performance (top 10)" empty={!campaigns.length}>
        <ResponsiveContainer>
          <BarChart data={campaigns} layout="vertical" margin={{ left: 12 }}>
            <CartesianGrid stroke={C.line} horizontal={false} />
            <XAxis type="number" allowDecimals={false} {...axis} />
            <YAxis type="category" dataKey="name" width={100} {...axis} />
            <Tooltip />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <Bar dataKey="visits" name="Visits" fill={C.botanical} radius={[0, 4, 4, 0]} />
            <Bar dataKey="clicks" name="Clicks" fill={C.wa} radius={[0, 4, 4, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>
      <ChartCard title="Number Performance (top 10)" empty={!numbers.length}>
        <ResponsiveContainer>
          <BarChart data={numbers} layout="vertical" margin={{ left: 12 }}>
            <CartesianGrid stroke={C.line} horizontal={false} />
            <XAxis type="number" allowDecimals={false} {...axis} />
            <YAxis type="category" dataKey="name" width={100} {...axis} />
            <Tooltip />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <Bar dataKey="visits" name="Visits" fill={C.gold} radius={[0, 4, 4, 0]} />
            <Bar dataKey="clicks" name="Clicks" fill={C.primary} radius={[0, 4, 4, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>
    </div>
  );
}

export function SourceChart({ report }: { report: AnalyticsReport }) {
  const data = report.sources.slice(0, 8);
  return (
    <ChartCard title="Traffic Source Distribution" empty={!data.length}>
      <ResponsiveContainer>
        <PieChart>
          <Pie data={data} dataKey="pageViews" nameKey="source" innerRadius={55} outerRadius={90} paddingAngle={2}>
            {data.map((d, i) => (
              <Cell key={d.source} fill={PIE[i % PIE.length]} />
            ))}
          </Pie>
          <Tooltip />
          <Legend wrapperStyle={{ fontSize: 12 }} />
        </PieChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

export function DailyTable({ report }: { report: AnalyticsReport }) {
  const rows = [...report.daily].reverse();
  return (
    <Card className="overflow-hidden p-0">
      <h3 className="px-5 pt-5 text-sm font-semibold text-forest">Daily Performance</h3>
      <div className="mt-3 max-h-80 overflow-auto">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-cream text-left text-xs uppercase tracking-wide text-muted">
            <tr>
              <th className="px-5 py-2">Date</th>
              <th className="px-3 py-2 text-right">Visits</th>
              <th className="px-3 py-2 text-right">Unique (est.)</th>
              <th className="px-3 py-2 text-right">Clicks</th>
              <th className="px-5 py-2 text-right">CTA rate</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((d) => (
              <tr key={d.date} className="border-t border-line">
                <td className="px-5 py-2">{d.date}</td>
                <td className="px-3 py-2 text-right tabular-nums">{d.pageViews}</td>
                <td className="px-3 py-2 text-right tabular-nums">{d.uniqueVisitors}</td>
                <td className="px-3 py-2 text-right tabular-nums">{d.whatsappClicks}</td>
                <td className="px-5 py-2 text-right tabular-nums">{d.ctaConversionRate}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

export const CONVERSION_NOTE =
  "CTA click conversion rate = WhatsApp button clicks ÷ landing page visits × 100. A click does not confirm that a WhatsApp message was sent.";
