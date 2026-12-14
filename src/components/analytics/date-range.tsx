"use client";

import { useState } from "react";
import { dayKey, presetRange, type PresetRange } from "@/lib/utils/dates";
import { Input, Select } from "@/components/ui";

export type RangeValue = { preset: PresetRange | "custom"; from: string; to: string };

const LABELS: Record<PresetRange | "custom", string> = {
  today: "Today",
  yesterday: "Yesterday",
  last7: "Last 7 days",
  last30: "Last 30 days",
  thisMonth: "This month",
  lastMonth: "Last month",
  custom: "Custom range",
};

export function initialRange(preset: PresetRange = "last7"): RangeValue {
  return { preset, ...presetRange(preset, dayKey()) };
}

export function DateRangePicker({ value, onChange }: { value: RangeValue; onChange: (v: RangeValue) => void }) {
  const [custom, setCustom] = useState({ from: value.from, to: value.to });
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select
        aria-label="Date range"
        value={value.preset}
        className="w-auto"
        onChange={(e) => {
          const p = e.target.value as RangeValue["preset"];
          if (p === "custom") onChange({ preset: "custom", ...custom });
          else onChange({ preset: p, ...presetRange(p, dayKey()) });
        }}
      >
        {Object.entries(LABELS).map(([k, l]) => (
          <option key={k} value={k}>
            {l}
          </option>
        ))}
      </Select>
      {value.preset === "custom" && (
        <>
          <Input
            type="date"
            aria-label="From"
            className="w-auto"
            value={custom.from}
            max={custom.to}
            onChange={(e) => {
              const v = { ...custom, from: e.target.value };
              setCustom(v);
              if (v.from && v.to && v.from <= v.to) onChange({ preset: "custom", ...v });
            }}
          />
          <Input
            type="date"
            aria-label="To"
            className="w-auto"
            value={custom.to}
            min={custom.from}
            onChange={(e) => {
              const v = { ...custom, to: e.target.value };
              setCustom(v);
              if (v.from && v.to && v.from <= v.to) onChange({ preset: "custom", ...v });
            }}
          />
        </>
      )}
    </div>
  );
}
