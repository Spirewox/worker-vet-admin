import { useState } from "react";
import { Command } from "cmdk";
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger } from "../ui/select";
import { Icon } from "./icons";

export interface DropdownOption<T extends string = string> {
  value: T;
  label: string;
  /** A second line that helps to choose. */
  hint?: string;
  /** The name of a brand icon. */
  icon?: string;
}

interface Props<T extends string> {
  value: T | undefined;
  onChange: (value: T) => void;
  options: DropdownOption<T>[];
  placeholder?: string;
  /** For the `for` of a visible label. */
  id?: string;
  /** The name, where no visible label gives one. */
  label?: string;
  /** Adds a search field. Left out, a list longer than eight gets one. */
  search?: boolean;
  size?: "default" | "small";
  disabled?: boolean;
  required?: boolean;
  className?: string;
  /** Where the cursor goes on closing, when that is not this control. */
  onClosed?: () => void;
  "aria-describedby"?: string;
}

// The select below cannot hold an empty value, and "All departments" is one.
const NONE = "__none";
const held = (value: string) => value || NONE;

const Words = ({ option }: { option: DropdownOption }) => (
  <span className="wv-pop__words"><span>{option.label}</span>{option.hint && <small>{option.hint}</small>}</span>
);

/** One choice from a list. Arrow keys, typing ahead, Home, End and Escape all work. */
export function Dropdown<T extends string>(props: Props<T>) {
  const { value, onChange, options, placeholder = "Choose one", id, label, size = "default", disabled, required, className, onClosed } = props;
  const chosen = options.find((o) => o.value === value);
  const face = (
    <span className="wv-drop__face" data-empty={!chosen || undefined}>
      {chosen?.icon && <Icon name={chosen.icon} className="w-4 h-4" />}
      <span>{chosen?.label ?? placeholder}</span>
    </span>
  );
  if (props.search ?? options.length > 8) return <Searchable {...props} chosen={chosen} face={face} />;
  return (
    <Select value={chosen ? held(chosen.value) : ""} onValueChange={(v) => onChange((v === NONE ? "" : v) as T)} disabled={disabled} required={required}>
      <SelectTrigger id={id} aria-label={label} aria-describedby={props["aria-describedby"]} data-size={size} className={className}>{face}</SelectTrigger>
      <SelectContent onCloseAutoFocus={onClosed && ((e) => { e.preventDefault(); onClosed(); })}>
        {options.map((o) => (
          <SelectItem key={o.value} value={held(o.value)} textValue={o.label}>
            {o.icon && <Icon name={o.icon} className="w-5 h-5" />}
            <Words option={o} />
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function Searchable<T extends string>({ onChange, options, id, label, size = "default", disabled, className = "", chosen, face, ...rest }: Props<T> & { chosen?: DropdownOption<T>; face: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen} modal>
      <PopoverTrigger asChild>
        <button type="button" id={id} role="combobox" aria-haspopup="listbox" aria-expanded={open} aria-label={label} aria-describedby={rest["aria-describedby"]}
          data-size={size} disabled={disabled} className={`wv-drop ${className}`}>
          {face}
          <Icon name="down" filled={false} className="wv-drop__chevron w-4 h-4" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="wv-pop--search">
        <Command
          defaultValue={chosen && held(chosen.value)}
          filter={(_, typed, words) => ((words ?? []).join(" ").toLowerCase().includes(typed.trim().toLowerCase()) ? 1 : 0)}
        >
          <div className="wv-pop__search">
            <Icon name="search" className="w-4 h-4" />
            <Command.Input placeholder="Search" aria-label={label ? `Search ${label.toLowerCase()}` : "Search the list"} />
          </div>
          <Command.List className="wv-pop__list" label={label ?? "Choices"}>
            <Command.Empty className="wv-pop__none">Nothing matches.</Command.Empty>
            {options.map((o) => (
              <Command.Item key={o.value} value={held(o.value)} keywords={[o.label, o.hint ?? ""]} className="wv-pop__item" data-state={o === chosen ? "checked" : undefined}
                onSelect={() => { onChange(o.value); setOpen(false); }}>
                {o.icon && <Icon name={o.icon} className="w-5 h-5" />}
                <Words option={o} />
                {o === chosen && <Tick />}
              </Command.Item>
            ))}
          </Command.List>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

/** The tick beside the choice. It is drawn on, once, as the list opens. */
export const Tick = () => (
  <svg viewBox="0 0 24 24" className="wv-pop__tick" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path pathLength={1} d="M5 12.5l4.500 4.500L19 7.500" /></svg>
);
