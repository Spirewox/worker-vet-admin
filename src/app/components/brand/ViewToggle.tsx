import { useCallback, useState } from "react";
import { Cards, Chart, TableIcon } from "./icons";

export type ViewMode = "cards" | "table";

const read = (key: string) => {
  try {
    const v = localStorage.getItem(key);
    return v === "cards" || v === "table" ? v : null;
  } catch {
    return null;
  }
};

/**
 * Which way a list is shown. The choice is kept for each list. Until a person
 * chooses, a phone gets cards, because a table there has to be scrolled sideways.
 */
export const useViewMode = (list: string, fallback: ViewMode = "cards") => {
  const key = `wv-view-${list}`;
  const [view, setState] = useState<ViewMode>(
    () => read(key) ?? (window.innerWidth < 640 ? "cards" : fallback)
  );
  const setView = useCallback((next: ViewMode) => {
    setState(next);
    try { localStorage.setItem(key, next); } catch { /* the choice lasts for this visit */ }
  }, [key]);
  return [view, setView] as const;
};

type Option<T extends string> = { value: T; label: string; icon: React.ComponentType<{ className?: string }> };

/** Two choices with a plate that slides to the one in use. */
export function Switcher<T extends string>({ value, onChange, options, label }: {
  value: T;
  onChange: (v: T) => void;
  options: [Option<T>, Option<T>];
  label: string;
}) {
  const second = options[1].value === value;
  return (
    <div role="group" aria-label={label} className="wv-switcher" data-second={second || undefined}>
      <span className="wv-switcher__plate" aria-hidden="true" />
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
          <o.icon className="w-4 h-4" />
          <span>{o.label}</span>
        </button>
      ))}
    </div>
  );
}

export const ViewToggle = ({ view, onChange }: { view: ViewMode; onChange: (v: ViewMode) => void }) => (
  <Switcher
    label="View as"
    value={view}
    onChange={onChange}
    options={[
      { value: "cards", label: "Cards", icon: Cards },
      { value: "table", label: "Table", icon: TableIcon },
    ]}
  />
);

export const ChartToggle = ({ view, onChange }: { view: "chart" | "table"; onChange: (v: "chart" | "table") => void }) => (
  <Switcher
    label="View as"
    value={view}
    onChange={onChange}
    options={[
      { value: "chart", label: "Chart", icon: Chart },
      { value: "table", label: "Table", icon: TableIcon },
    ]}
  />
);
