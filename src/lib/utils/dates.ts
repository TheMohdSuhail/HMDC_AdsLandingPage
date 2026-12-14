/** Date helpers. Analytics days are bucketed in ANALYTICS_TIMEZONE (default Asia/Kolkata). */

export function analyticsTimeZone(): string {
  return process.env.ANALYTICS_TIMEZONE || process.env.NEXT_PUBLIC_ANALYTICS_TIMEZONE || "Asia/Kolkata";
}

/** YYYY-MM-DD for the given instant in the analytics time zone. */
export function dayKey(date: Date = new Date(), timeZone: string = analyticsTimeZone()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

function parseDay(day: string): Date {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function fmt(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function addDays(day: string, n: number): string {
  const d = parseDay(day);
  d.setUTCDate(d.getUTCDate() + n);
  return fmt(d);
}

/** Inclusive list of days between from and to (capped to protect the server). */
export function daysBetween(from: string, to: string, cap = 400): string[] {
  const out: string[] = [];
  let cur = from;
  while (cur <= to && out.length < cap) {
    out.push(cur);
    cur = addDays(cur, 1);
  }
  return out;
}

export type PresetRange = "today" | "yesterday" | "last7" | "last30" | "thisMonth" | "lastMonth";

export function presetRange(preset: PresetRange, today: string = dayKey()): { from: string; to: string } {
  switch (preset) {
    case "today":
      return { from: today, to: today };
    case "yesterday": {
      const y = addDays(today, -1);
      return { from: y, to: y };
    }
    case "last7":
      return { from: addDays(today, -6), to: today };
    case "last30":
      return { from: addDays(today, -29), to: today };
    case "thisMonth":
      return { from: `${today.slice(0, 7)}-01`, to: today };
    case "lastMonth": {
      const firstThis = parseDay(`${today.slice(0, 7)}-01`);
      const lastPrev = new Date(firstThis);
      lastPrev.setUTCDate(0);
      return { from: `${fmt(lastPrev).slice(0, 7)}-01`, to: fmt(lastPrev) };
    }
  }
}

export function maxRangeDays(): number {
  return 400;
}
