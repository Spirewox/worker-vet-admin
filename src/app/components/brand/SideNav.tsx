// The side column: a list whose active plate travels, and a rail it folds to.
import * as React from "react";
import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { Tooltip, TooltipContent, TooltipTrigger } from "../ui/tooltip";
import { Icon } from "./icons";

export interface NavItem { path: string; label: string; icon: string }
export interface NavGroup { label?: string; items: NavItem[] }

const KEY = "wv-nav-collapsed";

export const useNavCollapsed = () => {
  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem(KEY) === "1"; } catch { return false; }
  });
  const toggle = useCallback(() => {
    setCollapsed((was) => {
      try { localStorage.setItem(KEY, was ? "0" : "1"); } catch { /* lasts for this visit */ }
      return !was;
    });
  }, []);
  return [collapsed, toggle] as const;
};

/** The round handle on the column's edge that folds and unfolds it. */
export const NavHandle = ({ collapsed, onToggle }: { collapsed: boolean; onToggle: () => void }) => (
  <button
    type="button"
    onClick={onToggle}
    className="wv-navhandle"
    aria-expanded={!collapsed}
    aria-label={collapsed ? "Expand the menu" : "Minimise the menu"}
    title={collapsed ? "Expand the menu" : "Minimise the menu"}
  >
    <Icon name={collapsed ? "right" : "left"} className="w-4 h-4" />
  </button>
);

/**
 * The plate is not a background on the active button. A second copy of the list,
 * in the plate's colours, lies over the first and shows only through a window.
 * When the page changes the window travels to the new link, its leading edge
 * first, so each label and icon turns over exactly where the plate passes it.
 */
export const NavList = ({
  groups, active, collapsed = false, onGo, label, away = "down",
}: {
  groups: NavGroup[];
  active: string | null;
  collapsed?: boolean;
  onGo: (path: string) => void;
  label: string;
  /** Where the plate goes when the page is in another list. */
  away?: "up" | "down";
}) => {
  const root = useRef<HTMLDivElement>(null);
  const items = useRef(new Map<string, HTMLButtonElement>());
  const last = useRef<number | null>(null);
  const [plate, setPlate] = useState<{ top: number; bottom: number; dir: "up" | "down" } | null>(null);
  const [ready, setReady] = useState(false);

  const measure = useCallback(() => {
    const box = root.current;
    if (!box) return;
    const h = box.offsetHeight;
    // Nothing can be measured while the column is hidden. Without this the
    // window would open over the whole list when the column comes back.
    if (!h) {
      last.current = null;
      setPlate(null);
      return;
    }
    const el = active ? items.current.get(active) : undefined;
    const top = el ? el.offsetTop : away === "down" ? h : 0;
    const bottom = el ? h - el.offsetTop - el.offsetHeight : away === "down" ? 0 : h;
    const dir = last.current !== null && top < last.current ? "up" : "down";
    if (last.current !== top) last.current = top;
    setPlate((p) => (p && p.top === top && p.bottom === bottom ? p : { top, bottom, dir }));
  }, [active, away]);

  useLayoutEffect(() => {
    measure();
    const box = root.current;
    if (!box) return;
    const watch = new ResizeObserver(measure);
    watch.observe(box);
    return () => watch.disconnect();
  }, [measure]);

  // The first position is set, not travelled to.
  useLayoutEffect(() => {
    const frame = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  const rows = (over: boolean) =>
    groups.map((group, i) => (
      <div key={group.label ?? i} className="wv-navlist__group">
        {group.label && (
          <p className="wv-navlist__label"><span>{group.label}</span></p>
        )}
        {group.items.map((item) => {
          const body = (
            <>
              <Icon name={item.icon} filled={over} className="w-5 h-5" />
              <span className="wv-navlist__text">{item.label}</span>
            </>
          );
          if (over) return <div key={item.path} className="wv-navlist__link">{body}</div>;
          const button = (
            <button
              type="button"
              ref={(el) => { if (el) items.current.set(item.path, el); else items.current.delete(item.path); }}
              onClick={() => onGo(item.path)}
              aria-current={item.path === active ? "page" : undefined}
              aria-label={collapsed ? item.label : undefined}
              className="wv-navlist__link"
            >
              {body}
            </button>
          );
          // The tooltip stays mounted either way, so folding does not rebuild the links.
          return (
            <Tooltip key={item.path}>
              <TooltipTrigger asChild>{button}</TooltipTrigger>
              {collapsed && (
                <TooltipContent side="right" sideOffset={12} className="bg-plate text-plate-foreground font-semibold">
                  {item.label}
                </TooltipContent>
              )}
            </Tooltip>
          );
        })}
      </div>
    ));

  return (
    <nav aria-label={label}>
      <div ref={root} className="wv-navlist" data-collapsed={collapsed || undefined}>
        {rows(false)}
        {plate && (
          <div
            aria-hidden="true"
            className="wv-navlist__over"
            data-dir={plate.dir}
            data-ready={ready || undefined}
            style={{ "--nav-top": `${plate.top}px`, "--nav-bottom": `${plate.bottom}px` } as React.CSSProperties}
          >
            {rows(true)}
          </div>
        )}
      </div>
    </nav>
  );
};
