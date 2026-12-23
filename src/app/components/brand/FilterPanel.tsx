import { useId, useRef, useState } from "react";
import { Icon } from "./icons";

/** One thing a list is narrowed by. With `clear`, it can be taken off by itself. */
export interface AppliedFilter { label: string; clear: () => void }

/** On a phone the open panel hides the list, so there it always starts folded; elsewhere as it was left. */
const remembered = (key: string) => {
  try {
    if (window.matchMedia?.("(max-width: 767px)").matches) return false;
    return localStorage.getItem(key) === "open";
  } catch { return false; }
};

/**
 * Filters that fold away. Closed, the bar says in words what is applied, so a
 * short list is never a mystery. Whether it is open is kept for each list.
 */
export const FilterPanel = ({ list, label = "Filters", icon = "settings", start, end, applied, count = applied.length, onClear, found, foot, children }: {
  /** Names the list, so its state can be remembered. */
  list: string;
  label?: string;
  icon?: string;
  /** Before the button, usually a search field. */
  start?: React.ReactNode;
  /** At the far end, usually the view switch. */
  end?: React.ReactNode;
  /** What is applied, in words, or as filters that can each be taken off. */
  applied: (string | AppliedFilter)[];
  count?: number;
  onClear?: () => void;
  /** How much is left, such as "4 of 12 jobs". */
  found?: string;
  /** Under the filters: what else can be done with them. Given, they stand in columns. */
  foot?: React.ReactNode;
  children: React.ReactNode;
}) => {
  const id = useId();
  const key = `wv-filters-${list}`;
  const [open, setOpen] = useState(() => remembered(key));
  const button = useRef<HTMLButtonElement>(null);
  // The control just used is about to go, so the cursor moves to one that stays.
  const stay = () => button.current?.focus({ preventScroll: true });
  const words = applied.filter((a): a is string => typeof a === "string");
  const chips = applied.filter((a): a is AppliedFilter => typeof a !== "string");
  const toggle = () => setOpen((was) => {
    try { localStorage.setItem(key, was ? "closed" : "open"); } catch { /* it lasts for this visit */ }
    return !was;
  });

  return (
    <div className="wv-filters">
      <div className="wv-filters__bar">
        {start && <div className="wv-filters__start">{start}</div>}
        <button ref={button} type="button" className="wv-filters__toggle" aria-expanded={open} aria-controls={id} onClick={toggle}>
          <Icon name={icon} className="w-4 h-4" />
          {label}
          {count > 0 && <span className="wv-filters__count" aria-label={`${count} applied`}>{count}</span>}
          <Icon name="down" filled={false} className="wv-filters__chevron w-4 h-4" />
        </button>
        {!open && words.length > 0 && <p className="wv-filters__applied">{words.join(", ")}</p>}
        {onClear && count > 0 && !chips.length && <button type="button" className="wv-filters__clear" onClick={onClear}>Clear</button>}
        {end && <div className="wv-filters__end">{end}</div>}
      </div>
      {chips.length > 0 && (
        <div className="wv-filters__chips">
          {found && <p className="wv-filters__found" role="status">{found}</p>}
          {chips.map((c) => (
            <button key={c.label} type="button" className="wv-applied" aria-label={`Take off: ${c.label}`} onClick={() => { stay(); c.clear(); }}>
              {c.label} <Icon name="failed" filled={false} className="w-4 h-4" />
            </button>
          ))}
          {onClear && <button type="button" className="wv-filters__clear" onClick={() => { stay(); onClear(); }}>Clear all</button>}
        </div>
      )}
      <div id={id} className="wv-filters__fold" data-open={open || undefined}>
        <div><div className="wv-filters__panel" data-columns={foot !== undefined || undefined}>
          {children}
          {foot !== undefined && <div className="wv-filters__foot">{foot}<button type="button" className="wv-filters__done" onClick={() => { stay(); toggle(); }}>{found ? `Show ${found}` : "Close the filters"}</button></div>}
        </div></div>
      </div>
    </div>
  );
};

/** One question a list can be narrowed by, with its answers in a row. */
export function FilterChips<T extends string>({ label, value, onChange, options }: {
  label: string;
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
}) {
  return (
    <fieldset className="wv-filters__group">
      <legend>{label}</legend>
      <div>
        {options.map((o) => (
          <button key={o.value} type="button" className="wv-filter" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>{o.label}</button>
        ))}
      </div>
    </fieldset>
  );
}
