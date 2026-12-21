import { useState } from "react";
import { PRESETS, toDay, type DateRange, type RangeKey } from "../../lib/dateRange";
import { Button } from "../ui/button";
import { Icon } from "./icons";

export const DateRangeFilter = ({ range, onChange }: {
  range: DateRange;
  onChange: (next: { key: RangeKey; from?: string; to?: string }) => void;
}) => {
  const today = toDay(new Date());
  const [open, setOpen] = useState(range.key === "custom");
  const [from, setFrom] = useState(range.from ?? today);
  const [to, setTo] = useState(range.to ?? today);
  const backwards = !!from && !!to && from > to;

  return (
    <div className="space-y-3">
      <div className="wv-toolbar" role="group" aria-label="Dates">
        {PRESETS.map((p) => (
          <button
            key={p.key}
            type="button"
            className="wv-filter"
            aria-pressed={!open && range.key === p.key}
            onClick={() => { setOpen(false); onChange({ key: p.key }); }}
          >
            {p.label}
          </button>
        ))}
        <button
          type="button"
          className="wv-filter"
          aria-pressed={open}
          aria-expanded={open}
          onClick={() => {
            if (!open) { setFrom(range.from ?? today); setTo(range.to ?? today); }
            setOpen(true);
          }}
        >
          <Icon name="calendar" className="w-4 h-4" /> Choose dates
        </button>
      </div>
      {open && (
        <form
          className="flex flex-wrap items-end gap-3 animate-in fade-in slide-in-from-top-2 duration-200"
          onSubmit={(e) => { e.preventDefault(); if (from && to && !backwards) onChange({ key: "custom", from, to }); }}
        >
          <label className="grid gap-1.5 text-sm font-semibold text-foreground-secondary">
            From
            <input type="date" required value={from} max={today} onChange={(e) => setFrom(e.target.value)}
              className="h-11 rounded-control border border-input bg-card px-3 font-normal text-foreground" />
          </label>
          <label className="grid gap-1.5 text-sm font-semibold text-foreground-secondary">
            To
            <input type="date" required value={to} max={today} onChange={(e) => setTo(e.target.value)}
              aria-invalid={backwards || undefined} aria-describedby={backwards ? "wv-dates-error" : undefined}
              className="h-11 rounded-control border border-input bg-card px-3 font-normal text-foreground" />
          </label>
          <Button type="submit" variant="outline" disabled={!from || !to || backwards}>Show these dates</Button>
          {backwards && (
            <p id="wv-dates-error" role="alert" className="w-full text-sm text-destructive">
              The first date is after the last. Swap them to continue.
            </p>
          )}
        </form>
      )}
    </div>
  );
};
