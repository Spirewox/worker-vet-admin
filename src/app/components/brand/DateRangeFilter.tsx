import { useEffect, useState } from "react";
import { PRESETS, readableDay, toDay, type DateRange, type RangeKey } from "../../lib/dateRange";
import { Calendar } from "./Calendar";
import { FilterPanel } from "./FilterPanel";

/** The dates a page looks at: the usual spans, or any two days on the calendar. */
export const DateRangeFilter = ({ range, onChange }: {
  range: DateRange;
  onChange: (next: { key: RangeKey; from?: string; to?: string }) => void;
}) => {
  // The first day of a new range, until its last day is chosen.
  const [start, setStart] = useState<string>();
  useEffect(() => { setStart(undefined); }, [range.key, range.from, range.to]);

  return (
    <FilterPanel list="dates" label="Dates" icon="calendar" applied={[range.label]} count={0}>
      <div className="wv-filters__dates">
        <fieldset className="wv-filters__group">
          <legend>Show</legend>
          <div className="wv-filters__presets">
            {PRESETS.map((p) => (
              <button key={p.key} type="button" className="wv-filter" aria-pressed={!start && range.key === p.key} onClick={() => { setStart(undefined); onChange({ key: p.key }); }}>
                {p.label}
              </button>
            ))}
          </div>
        </fieldset>
        <div className="min-w-0">
          <Calendar
            from={start ?? range.from}
            to={start ? undefined : range.to}
            max={toDay(new Date())}
            onChange={(next) => {
              if (!next.to) return setStart(next.from);
              setStart(undefined);
              onChange({ key: "custom", from: next.from, to: next.to });
            }}
          />
          <p className="text-sm text-muted-foreground mt-3" aria-live="polite">
            {start ? `From ${readableDay(start)}. Choose the last day.` : "Choose a first day, then a last day."}
          </p>
        </div>
      </div>
    </FilterPanel>
  );
};
