// The panels shared by the dashboard and analytics. One measure and one axis to
// a chart, with the same numbers a press away as a table.
import * as React from "react";
import { LoadingBlock } from "../brand/Loader";
import {
  Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { ChartToggle } from "../brand/ViewToggle";
import type { MetricsRes } from "../../hooks/useDashboard";
import type { DateRange } from "../../lib/dateRange";
import { isOn } from "../../lib/features";

const tick = { fontSize: 13, fill: "var(--wv-text-muted)" };
const tooltip = {
  borderRadius: 8, border: "1px solid var(--wv-border)", background: "var(--wv-surface)",
  color: "var(--wv-text)", fontSize: 14,
};

export const Panel = ({ title, sub, action, foot, className = "", children }: {
  title: string;
  sub?: React.ReactNode;
  action?: React.ReactNode;
  foot?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) => (
  <section className={`wv-panel ${className}`} aria-label={title.replace(/\.$/, "")}>
    <div className="wv-panel__head flex-wrap">
      <div className="min-w-0 flex-1 basis-32">
        <h2 className="wv-panel__title">{title}</h2>
        {sub && <p className="wv-panel__sub">{sub}</p>}
      </div>
      {action}
    </div>
    <div className="wv-panel__body flex-1">{children}</div>
    {foot && <div className="wv-panel__foot">{foot}</div>}
  </section>
);

const Waiting = ({ loading, empty = ["Nothing recorded in these dates.", "Choose a longer period to see more."] }: { loading?: boolean; empty?: [title: string, words: string] }) =>
  loading ? (
    <LoadingBlock className="h-56 rounded-control" label="Loading the chart" />
  ) : (
    <div className="h-56 flex flex-col justify-center">
      <p className="font-semibold text-foreground">{empty[0]}</p>
      <p className="text-muted-foreground mt-1">{empty[1]}</p>
    </div>
  );

export interface Point { label: string; value: number }

const PointTable = ({ head, measure, rows, format }: {
  head: string; measure: string; rows: Point[]; format: (v: number) => string;
}) => (
  <div className="max-h-70 overflow-y-auto" tabIndex={0} role="region" aria-label={`${measure}, as a table`}>
    <table className="wv-table">
      <thead><tr><th scope="col">{head}</th><th scope="col" className="wv-num">{measure}</th></tr></thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={`${r.label}-${i}`}><td>{r.label}</td><td className="wv-num tabular-nums">{format(r.value)}</td></tr>
        ))}
      </tbody>
    </table>
  </div>
);

/** A measure over time: bars for a count, a line for a rate. */
export const TimePanel = ({
  title, sub, measure, data, loading, kind = "bar", percent, format = (v) => v.toLocaleString(), short, className,
}: {
  title: string;
  sub?: React.ReactNode;
  measure: string;
  data: Point[];
  loading?: boolean;
  kind?: "bar" | "line";
  percent?: boolean;
  format?: (v: number) => string;
  /** A shorter form for the axis. */
  short?: (v: number) => string;
  className?: string;
}) => {
  const [view, setView] = React.useState<"chart" | "table">("chart");
  // A list, not a fragment: the chart library looks at its direct children.
  const axes = [
    <CartesianGrid key="grid" vertical={false} stroke="var(--wv-border)" />,
    <XAxis key="x" dataKey="label" tick={tick} axisLine={false} tickLine={false} minTickGap={24} />,
    <YAxis
      key="y" tick={tick} axisLine={false} tickLine={false} width={52} allowDecimals={false}
      domain={percent ? [0, 100] : undefined} tickFormatter={short ?? format}
    />,
    <Tooltip key="tip" cursor={kind === "bar" ? { fill: "var(--wv-surface-tint)" } : { stroke: "var(--wv-border)" }} contentStyle={tooltip} formatter={(v) => [format(Number(v)), measure]} />,
  ];
  return (
    <Panel title={title} sub={sub} className={className} action={!!data.length && <ChartToggle view={view} onChange={setView} />}>
      {!data.length ? <Waiting loading={loading} />
        : view === "table" ? <PointTable head="Period" measure={measure} rows={data} format={format} />
        : (
          <ResponsiveContainer width="100%" height={280}>
            {kind === "bar" ? (
              <BarChart data={data} margin={{ left: 0, right: 8, top: 8 }}>
                {axes}
                <Bar dataKey="value" name={measure} fill="var(--wv-chart-series-1)" radius={[4, 4, 0, 0]} maxBarSize={36} animationDuration={320} />
              </BarChart>
            ) : (
              <LineChart data={data} margin={{ left: 0, right: 8, top: 8 }}>
                {axes}
                <Line dataKey="value" name={measure} stroke="var(--wv-chart-series-1)" strokeWidth={2} dot={data.length < 15 ? { r: 3, fill: "var(--wv-chart-series-1)" } : false} animationDuration={320} />
              </LineChart>
            )}
          </ResponsiveContainer>
        )}
    </Panel>
  );
};

/** A breakdown or a funnel: one hue, the value written at the end of each bar. */
export const BarsPanel = ({ title, sub, head, measure, rows, max, loading, empty, foot, format = (v) => v.toLocaleString(), className }: {
  title: string;
  sub?: React.ReactNode;
  head: string;
  measure: string;
  rows: (Point & { note?: string })[];
  /** What a full bar stands for. The largest value when it is left out. */
  max?: number;
  loading?: boolean;
  /** What to say when there is nothing, if the dates are not the reason. */
  empty?: [title: string, words: string];
  foot?: React.ReactNode;
  format?: (v: number) => string;
  className?: string;
}) => {
  const [view, setView] = React.useState<"chart" | "table">("chart");
  const full = max ?? Math.max(...rows.map((r) => r.value), 1);
  return (
    <Panel title={title} sub={sub} className={className} foot={foot} action={!!rows.length && <ChartToggle view={view} onChange={setView} />}>
      {!rows.length ? <Waiting loading={loading} empty={empty} />
        : view === "table" ? <PointTable head={head} measure={measure} rows={rows} format={format} />
        : (
          <dl className="wv-bars">
            {rows.map((r) => (
              <React.Fragment key={r.label}>
                <dt>{r.label}{r.note && <span className="block text-sm text-muted-foreground">{r.note}</span>}</dt>
                <dd className="wv-bars__track">
                  {r.value > 0 && <span className="wv-bars__fill transition-[width] duration-(--wv-duration-page)" style={{ width: `${(r.value / full) * 100}%` }} />}
                </dd>
                <dd className="wv-bars__value">{format(r.value)}</dd>
              </React.Fragment>
            ))}
          </dl>
        )}
    </Panel>
  );
};

/** Change, in words. Nothing at all when there is nothing to compare with. */
export const changeText = (n: number | undefined | null, dated: boolean, words: [string, string] = ["more", "fewer"]) => {
  if (n == null) return undefined;
  const than = dated ? "the period before" : "last month";
  return n === 0 ? `The same as ${than}` : `${Math.abs(n)}% ${n > 0 ? words[0] : words[1]} than ${than}`;
};

/** A change between two rates, which is counted in points. */
export const pointsText = (n: number | undefined | null, dated: boolean) => {
  if (n == null) return undefined;
  const than = dated ? "the period before" : "last month", points = Math.abs(Math.round(n * 10) / 10);
  return !points ? `The same as ${than}` : `${points} point${points === 1 ? "" : "s"} ${n > 0 ? "higher" : "lower"} than ${than}`;
};

/**
 * Whether the figures really are for the dates chosen. A server that has not
 * learned the date filter answers for all time, and the page must say so.
 */
export const periodOf = (range: DateRange, metrics?: MetricsRes) => {
  const asked = !!range.from;
  const applied = asked && metrics?.period?.from === range.from && metrics?.period?.to === range.to;
  return { dated: applied, ignored: asked && !!metrics && !applied, label: asked && !applied && metrics ? "All time" : range.label };
};

export const DatesIgnored = () => (
  <p role="status" className="rounded-control border border-border-strong bg-card px-4 py-3 text-foreground-secondary">
    <span className="font-semibold text-foreground">{isOn("payments") ? "Candidates, tests and revenue are for all time." : "Candidates and tests are for all time."}</span> The server does not filter them by date yet.
  </p>
);
