// wv-ok-file layout: day numbers sit in the middle of their cells
import { useEffect, useState } from "react";
import { DayPicker, type DateRange as Picked } from "react-day-picker";
import { enGB } from "date-fns/locale";
import { toDay } from "../../lib/dateRange";
import { Dropdown } from "./Dropdown";
import { Icon } from "./icons";

const asDate = (day?: string) => (day ? new Date(`${day}T00:00:00`) : undefined);

const useWide = () => {
  const [wide, setWide] = useState(() => window.matchMedia("(min-width: 768px)").matches);
  useEffect(() => {
    const q = window.matchMedia("(min-width: 768px)");
    const on = () => setWide(q.matches);
    q.addEventListener("change", on);
    return () => q.removeEventListener("change", on);
  }, []);
  return wide;
};

/**
 * Two months side by side, one on a phone. The first day chosen starts the
 * range and the second ends it, in whichever order they are chosen, so there
 * is no wrong way round. Days are YYYY-MM-DD.
 */
export const Calendar = ({ from, to, onChange, max }: {
  from?: string;
  to?: string;
  /** Called with a start alone after the first day, and with both after the second. */
  onChange: (next: { from: string; to?: string }) => void;
  /** The last day that can be chosen. Left out, any day can. */
  max?: string;
}) => {
  const wide = useWide();
  const last = asDate(max);
  const months = wide ? 2 : 1;
  const opening = asDate(from) ?? last ?? new Date();
  const [month, setMonth] = useState(() =>
    // Open so that the latest month is on the right and nothing after it is blank.
    wide && last && opening.getFullYear() === last.getFullYear() && opening.getMonth() === last.getMonth()
      ? new Date(last.getFullYear(), last.getMonth() - 1, 1)
      : new Date(opening.getFullYear(), opening.getMonth(), 1));
  const [over, setOver] = useState<Date>();

  const start = asDate(from);
  const end = asDate(to);
  const preview: Picked | undefined = start && !end && over
    ? (over < start ? { from: over, to: start } : { from: start, to: over })
    : undefined;
  const thisYear = (last ?? new Date()).getFullYear();
  const years = Array.from({ length: 6 }, (_, i) => thisYear - i);
  if (!years.includes(month.getFullYear())) years.push(month.getFullYear());

  const pick = (day: Date) => {
    const value = toDay(day);
    if (!from || to) return onChange({ from: value });
    onChange(value < from ? { from: value, to: from } : { from, to: value });
  };

  return (
    <div className="wv-cal" onMouseLeave={() => setOver(undefined)}>
      <DayPicker
        locale={enGB}
        weekStartsOn={1}
        numberOfMonths={months}
        month={month}
        onMonthChange={setMonth}
        toDate={last}
        disabled={last ? { after: last } : undefined}
        onDayClick={(day, m) => { if (!m.disabled) pick(day); }}
        onDayMouseEnter={(day) => setOver(day)}
        onDayFocus={(day) => setOver(day)}
        modifiers={{
          chosen: [start, end].filter((d): d is Date => !!d),
          first: start && end && from !== to ? start : [],
          final: start && end && from !== to ? end : [],
          within: start && end ? { from: start, to: end } : [],
          preview: preview ?? [],
        }}
        modifiersClassNames={{ chosen: "is-chosen", first: "is-first", final: "is-final", within: "is-within", preview: "is-preview", today: "is-today", outside: "is-outside", disabled: "is-disabled" }}
        classNames={{
          months: "wv-cal__months", month: "wv-cal__month", caption: "wv-cal__caption", caption_label: "wv-cal__title",
          nav: "wv-cal__nav", nav_button: "wv-cal__step", table: "wv-cal__table", head_cell: "wv-cal__weekday", cell: "wv-cal__cell", day: "wv-cal__day",
        }}
        components={{
          IconLeft: () => <Icon name="left" className="w-5 h-5" />,
          IconRight: () => <Icon name="right" className="w-5 h-5" />,
        }}
      />
      <div className="wv-cal__year">
        <span>Year</span>
        <Dropdown size="small" className="w-28!" label="Year" value={String(month.getFullYear())}
          options={years.map((y) => ({ value: String(y), label: String(y) }))}
          onChange={(y) => {
            const next = new Date(Number(y), month.getMonth(), 1);
            setMonth(last && next > last ? new Date(last.getFullYear(), last.getMonth(), 1) : next);
          }} />
      </div>
    </div>
  );
};
