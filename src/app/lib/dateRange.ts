// The dates a page is looking at. They live in the address, so a view can be
// bookmarked, shared, and carried from the dashboard to analytics.
import { useCallback, useMemo } from "react";
import { useSearchParams } from "react-router-dom";

export type RangeKey = "7d" | "30d" | "90d" | "12m" | "all" | "custom";

export interface DateRange {
  key: RangeKey;
  /** First and last day, as YYYY-MM-DD. Both are left out for all time. */
  from?: string;
  to?: string;
  /** "Last 30 days", or the days themselves for a custom range. */
  label: string;
}

/** What a request needs of a range. */
export type Period = Pick<DateRange, "from" | "to">;

export const PRESETS: { key: Exclude<RangeKey, "custom">; label: string; days?: number }[] = [
  { key: "7d", label: "Last 7 days", days: 7 },
  { key: "30d", label: "Last 30 days", days: 30 },
  { key: "90d", label: "Last 90 days", days: 90 },
  { key: "12m", label: "Last 12 months", days: 365 },
  { key: "all", label: "All time" },
];

// Days are the person's own, not UTC's: a test taken late in the evening
// belongs to that evening.
export const toDay = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const isDay = (v: string | null): v is string => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(new Date(`${v}T00:00:00`).getTime());

export const readableDay = (day: string) =>
  new Date(`${day}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

const preset = (key: RangeKey): DateRange => {
  const p = PRESETS.find((x) => x.key === key) ?? PRESETS[1];
  if (!p.days) return { key: p.key, label: p.label };
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (p.days - 1));
  return { key: p.key, label: p.label, from: toDay(start), to: toDay(now) };
};

export const useDateRange = (fallback: Exclude<RangeKey, "custom"> = "30d") => {
  const [params, setParams] = useSearchParams();
  const key = params.get("range");
  const from = params.get("from");
  const to = params.get("to");

  const range = useMemo<DateRange>(() => {
    if (key === "custom" && isDay(from) && isDay(to) && from <= to) {
      return { key: "custom", from, to, label: from === to ? readableDay(from) : `${readableDay(from)} to ${readableDay(to)}` };
    }
    return preset(PRESETS.some((p) => p.key === key) ? (key as RangeKey) : fallback);
  }, [key, from, to, fallback]);

  const setRange = useCallback((next: { key: RangeKey; from?: string; to?: string }) => {
    setParams((prev) => {
      const p = new URLSearchParams(prev);
      p.set("range", next.key);
      if (next.key === "custom" && next.from && next.to) { p.set("from", next.from); p.set("to", next.to); }
      else { p.delete("from"); p.delete("to"); }
      return p;
    }, { replace: true });
  }, [setParams]);

  return [range, setRange] as const;
};

/** Whether a moment falls inside the range, last day included. */
export const inRange = (range: Period, value?: string | Date | null) => {
  if (!range.from || !range.to) return true;
  if (!value) return false;
  const day = toDay(new Date(value));
  return day >= range.from && day <= range.to;
};

/** "from=…&to=…", or nothing for all time. */
export const rangeQuery = (range?: Period) =>
  range?.from && range?.to ? `from=${range.from}&to=${range.to}` : "";
