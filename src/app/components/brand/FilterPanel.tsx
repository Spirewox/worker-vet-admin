import { useId, useState } from "react";
import { Icon } from "./icons";

const remembered = (key: string) => {
  try { return localStorage.getItem(key) === "open"; } catch { return false; }
};

/**
 * Filters that fold away. Closed, the bar says in words what is applied, so a
 * short list is never a mystery. Whether it is open is kept for each list.
 */
export const FilterPanel = ({ list, label = "Filters", icon = "settings", start, end, applied, count = applied.length, onClear, children }: {
  /** Names the list, so its state can be remembered. */
  list: string;
  label?: string;
  icon?: string;
  /** Before the button, usually a search field. */
  start?: React.ReactNode;
  /** At the far end, usually the view switch. */
  end?: React.ReactNode;
  /** What is applied, in words. */
  applied: string[];
  count?: number;
  onClear?: () => void;
  children: React.ReactNode;
}) => {
  const id = useId();
  const key = `wv-filters-${list}`;
  const [open, setOpen] = useState(() => remembered(key));
  const toggle = () => setOpen((was) => {
    try { localStorage.setItem(key, was ? "closed" : "open"); } catch { /* it lasts for this visit */ }
    return !was;
  });

  return (
    <div className="wv-filters">
      <div className="wv-filters__bar">
        {start && <div className="wv-filters__start">{start}</div>}
        <button type="button" className="wv-filters__toggle" aria-expanded={open} aria-controls={id} onClick={toggle}>
          <Icon name={icon} className="w-4 h-4" />
          {label}
          {count > 0 && <span className="wv-filters__count" aria-label={`${count} applied`}>{count}</span>}
          <Icon name="down" filled={false} className="wv-filters__chevron w-4 h-4" />
        </button>
        {!open && applied.length > 0 && <p className="wv-filters__applied">{applied.join(", ")}</p>}
        {onClear && count > 0 && <button type="button" className="wv-filters__clear" onClick={onClear}>Clear</button>}
        {end && <div className="wv-filters__end">{end}</div>}
      </div>
      <div id={id} className="wv-filters__fold" data-open={open || undefined}>
        <div><div className="wv-filters__panel">{children}</div></div>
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
