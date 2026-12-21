import * as React from "react";
import { FlatIcon } from "./icons";

/** The top of every page: an illustrated icon, what the page is, one line, and its action at the end. */
export const PageHead = ({
  icon, label, title, children, action,
}: {
  icon: string;
  label: string;
  title: string;
  children?: React.ReactNode;
  action?: React.ReactNode;
}) => (
  <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
    <div className="flex items-start gap-4 min-w-0">
      <span className="hidden sm:flex w-18 h-18 shrink-0 items-center justify-center rounded-card bg-card shadow-resting">
        <FlatIcon name={icon} className="w-11 h-11" />
      </span>
      <div className="min-w-0">
        <p className="text-label tracking-label uppercase font-semibold text-muted-foreground">{label}</p>
        <h1 className="font-display font-extrabold text-h2 tracking-display leading-display text-foreground mt-1">{title}</h1>
        {children && <p className="text-muted-foreground mt-2">{children}</p>}
      </div>
    </div>
    {action && <div className="flex flex-wrap items-center gap-2 shrink-0">{action}</div>}
  </div>
);
