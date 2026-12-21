import { Fragment } from "react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "../ui/dropdown-menu";
import { Icon } from "./icons";

export interface MenuAction {
  label: string;
  /** The name of a brand icon. */
  icon?: string;
  hint?: string;
  onSelect: () => void;
  disabled?: boolean;
  /** Draws a line above, to keep this apart from the rest. */
  apart?: boolean;
}

/** What can be done to one thing, behind one button. */
export const ActionMenu = ({ label, actions, head, children, align = "end", className }: {
  /** Names the button and the menu: "More for Ward nurse". */
  label: string;
  actions: MenuAction[];
  /** Words at the top of the menu. */
  head?: React.ReactNode;
  /** The face of the button. Left out, it is the three dots. */
  children?: React.ReactNode;
  align?: "start" | "end";
  className?: string;
}) => (
  // Not modal: an action may open a dialog, and two locks on the page do not mix.
  <DropdownMenu modal={false}>
    <DropdownMenuTrigger className={className ?? "wv-more"} aria-label={label}>
      {children ?? <Icon name="more" className="w-5 h-5" />}
    </DropdownMenuTrigger>
    <DropdownMenuContent align={align}>
      {head && <DropdownMenuLabel>{head}</DropdownMenuLabel>}
      {actions.map((a) => (
        <Fragment key={a.label}>
          {a.apart && <DropdownMenuSeparator />}
          <DropdownMenuItem onSelect={a.onSelect} disabled={a.disabled}>
            {a.icon && <Icon name={a.icon} className="w-5 h-5" />}
            <span className="wv-pop__words"><span>{a.label}</span>{a.hint && <small>{a.hint}</small>}</span>
          </DropdownMenuItem>
        </Fragment>
      ))}
    </DropdownMenuContent>
  </DropdownMenu>
);
