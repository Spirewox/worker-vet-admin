import * as React from "react";
import certified from "../../assets/illustration/certified.webp";
import empty from "../../assets/illustration/empty.webp";
import hired from "../../assets/illustration/hired.webp";
import jobs from "../../assets/illustration/jobs.webp";
import learning from "../../assets/illustration/learning.webp";
import payment from "../../assets/illustration/payment.webp";
import searching from "../../assets/illustration/searching.webp";
import test from "../../assets/illustration/test.webp";

export const figures = { certified, empty, hired, jobs, learning, payment, searching, test };
export type FigureName = keyof typeof figures;

// How wide each scene sits in its panel, so a figure is shown whole or cut by
// the bottom edge, never by the sides.
const width: Record<FigureName, string> = {
  certified: "112%", empty: "112%", hired: "88%", jobs: "88%",
  learning: "96%", payment: "104%", searching: "112%", test: "96%",
};

/** An empty screen says what will appear here and gives the one action that fills it. */
export const EmptyState = ({
  figure = "empty", title, children, action, className = "",
}: {
  figure?: FigureName;
  title: string;
  children?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) => (
  <div className={`wv-empty ${className}`}>
    <div className="wv-empty__figure">
      <img src={figures[figure]} alt="" style={{ width: width[figure] }} />
    </div>
    <div className="wv-empty__body">
      <h3 className="font-display font-extrabold text-h4 tracking-display leading-display text-foreground">{title}</h3>
      {children && <p className="text-muted-foreground max-w-prose">{children}</p>}
      {action}
    </div>
  </div>
);
