import { useEffect, useId, useRef, useState } from "react";
import { Command } from "cmdk";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover";
import { Tick, type DropdownOption } from "./Dropdown";
import { Icon, X } from "./icons";

/** A field that waits for a pause in the typing before the list follows it. */
export const TypedInput = ({ value, onChange, ...rest }: Omit<React.ComponentProps<typeof Input>, "value" | "onChange"> & { value: string; onChange: (value: string) => void }) => {
  const [typed, setTyped] = useState(value);
  // Cleared or changed from elsewhere: show that instead.
  const [known, setKnown] = useState(value);
  const [sent, setSent] = useState(value);
  // Its own words coming back must not undo what was typed in the meantime.
  if (value !== known) { setKnown(value); if (value !== sent) { setSent(value); setTyped(value); } }
  const send = useRef(onChange);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => { send.current = onChange; });
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return (
    <Input {...rest} value={typed}
      onChange={(e) => { const next = e.target.value; setTyped(next); window.clearTimeout(timer.current); timer.current = window.setTimeout(() => { setSent(next); send.current(next); }, 400); }}
      onBlur={() => { window.clearTimeout(timer.current); if (typed !== value) { setSent(typed); onChange(typed); } }} />
  );
};

/** Several answers to one question. The list stays open while they are chosen. */
export const FilterMany = ({ label, any, value, onChange, options }: {
  label: string;
  /** What it says when nothing is chosen, such as "Any employer". */
  any: string;
  value: string[];
  onChange: (value: string[]) => void;
  options: DropdownOption[];
}) => {
  const [open, setOpen] = useState(false);
  // One chosen earlier stays in the list, though no record has it now.
  const all = [...options, ...value.filter((v) => !options.some((o) => o.value === v)).map((v) => ({ value: v, label: v }) as DropdownOption)];
  const first = all.find((o) => o.value === value[0])?.label;
  const face = !value.length ? any : value.length === 1 ? first : `${value.length} chosen`;
  return (
    <div className="wv-filters__field">
      <span>{label}</span>
      <Popover open={open} onOpenChange={setOpen} modal>
        <PopoverTrigger asChild>
          <button type="button" role="combobox" aria-haspopup="listbox" aria-expanded={open} aria-label={`${label}: ${face}`} className="wv-drop">
            <span className="wv-drop__face" data-empty={!value.length || undefined}><span>{face}</span></span>
            <Icon name="down" filled={false} className="wv-drop__chevron w-4 h-4" />
          </button>
        </PopoverTrigger>
        <PopoverContent align="start" className="wv-pop--search">
          <Command filter={(_, find, words) => ((words ?? []).join(" ").toLowerCase().includes(find.trim().toLowerCase()) ? 1 : 0)}>
            <div className="wv-pop__search">
              <Icon name="search" className="w-4 h-4" />
              <Command.Input placeholder="Search" aria-label={`Search ${label.toLowerCase()}`} />
            </div>
            <Command.List className="wv-pop__list" label={label} aria-multiselectable>
              <Command.Empty className="wv-pop__none">{all.length ? "Nothing matches." : "Nothing on record yet."}</Command.Empty>
              {all.map((o) => {
                const on = value.includes(o.value);
                return (
                  <Command.Item key={o.value} value={o.value} keywords={[o.label, o.hint ?? ""]} className="wv-pop__item" data-state={on ? "checked" : undefined} aria-checked={on}
                    onSelect={() => onChange(on ? value.filter((v) => v !== o.value) : [...value, o.value])}>
                    <span className="wv-pop__words"><span>{o.label}</span>{o.hint && <small>{o.hint}</small>}</span>
                    {on && <Tick />}
                  </Command.Item>
                );
              })}
            </Command.List>
          </Command>
        </PopoverContent>
      </Popover>
    </div>
  );
};

/** The two ends of a range of numbers or days. Either can be left empty. */
export const FilterSpan = ({ label, from, to, onChange, days, hints = ["Any", "Any"], ...rest }: {
  label: string; from: string; to: string;
  onChange: (change: { from?: string; to?: string }) => void;
  days?: boolean;
  hints?: [string, string];
} & Pick<React.ComponentProps<typeof Input>, "min" | "max" | "step" | "disabled">) => {
  const kind = days ? { type: "date" } : { type: "number", inputMode: "decimal" as const };
  return (
    <fieldset className="wv-filters__group wv-filters__span" data-days={days || undefined}>
      <legend>{label}</legend>
      <div>
        <TypedInput {...kind} {...rest} aria-label={`${label}, from`} placeholder={hints[0]} value={from} onChange={(v) => onChange({ from: v })} />
        <span aria-hidden="true">to</span>
        <TypedInput {...kind} {...rest} aria-label={`${label}, to`} placeholder={hints[1]} value={to} onChange={(v) => onChange({ to: v })} />
      </div>
    </fieldset>
  );
};

interface Saved { name: string; query: string }
const readSaved = (key: string): Saved[] => {
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(kept) ? kept.filter((s): s is Saved => typeof s?.name === "string" && typeof s?.query === "string") : [];
  } catch { return []; }
};

/** Sets of filters kept under a name, in this browser. */
export const SavedFilters = ({ list, query, filtered, onUse }: {
  list: string;
  /** The filters as they stand. */
  query: string;
  /** Whether there is anything to save. */
  filtered: boolean;
  onUse: (query: string) => void;
}) => {
  const id = useId();
  const key = `wv-saved-${list}`;
  const [saved, setSaved] = useState(() => readSaved(key));
  const [name, setName] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const keep = (next: Saved[]) => {
    try { localStorage.setItem(key, JSON.stringify(next)); setSaved(next); setName(null); setFailed(false); } catch { setFailed(true); }
  };
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const called = name?.trim();
    if (called) keep([...saved.filter((s) => s.name.toLowerCase() !== called.toLowerCase()), { name: called, query }]);
  };
  const known = saved.some((s) => s.query === query);
  if (!saved.length && !filtered) return null;
  return (
    <div className="wv-filters__saved">
      {!!saved.length && (
        <fieldset className="wv-filters__group">
          <legend>Saved filters</legend>
          <div>
            {saved.map((s) => (
              <span key={s.name} className="wv-applied" data-on={s.query === query || undefined}>
                <button type="button" aria-pressed={s.query === query} onClick={() => onUse(s.query)}>{s.name}</button>
                <button type="button" aria-label={`Delete the saved filters ${s.name}`} onClick={() => keep(saved.filter((x) => x !== s))}><X className="w-4 h-4" /></button>
              </span>
            ))}
          </div>
        </fieldset>
      )}
      {filtered && !known && (name === null
        ? <button type="button" className="wv-filters__clear" onClick={() => setName("")}>Save these filters</button>
        : (
          <form onSubmit={save} className="wv-filters__name">
            <label htmlFor={id}>Name these filters</label>
            <div>
              <Input id={id} autoFocus maxLength={40} placeholder="To follow up" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === "Escape") setName(null); }} />
              <Button type="submit" variant="outline" disabled={!name.trim()}>Save</Button>
              <Button type="button" variant="ghost" onClick={() => setName(null)}>Cancel</Button>
            </div>
          </form>
        ))}
      {failed && <p role="alert" className="text-sm text-destructive">The filters were not saved. This browser does not let the page keep them.</p>}
    </div>
  );
};
