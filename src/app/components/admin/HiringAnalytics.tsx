import { Link } from "react-router-dom";
import { StatCard } from "../AdminDashboard";
import { useAdminPermissions } from "../../lib/adminLevel";
import { useFunnel } from "../../hooks/useAnalytics";
import { useEmployees, useInterviews } from "../../hooks/useHiring";
import type { DateRange } from "../../lib/dateRange";
import { hiringCounts, interviewEnds, testAgainstWork, traitsAtWork, waysOfLeaving } from "../../lib/hiringStats";
import { EmptyState } from "../brand/EmptyState";
import { isOn } from "../../lib/features";
import { Button } from "../ui/button";
import { BarsPanel } from "./charts";

/** Below this many people rated, one person moves the average too far to judge the test by it. */
const ENOUGH = 20;
const outOfFive = (v: number) => `${v.toFixed(1)} of 5`;
const count = (n: number, one: string, many: string) => `${n.toLocaleString()} ${n === 1 ? one : many}`;

/** From sign-up to the job, and whether the test was right about the people hired. */
export const HiringAnalytics = ({ isAdmin, range, ignored, label }: {
  isAdmin: boolean; range: DateRange;
  /** The server answered for all time, whatever dates were asked for. */
  ignored: boolean; label: string;
}) => {
  const owner = useAdminPermissions().level === "owner";
  const { data: funnel, isLoading: funnelLoading } = useFunnel(isAdmin, range);
  const interviews = useInterviews();
  const employees = useEmployees();
  const loading = interviews.isLoading || employees.isLoading;
  const failed = interviews.isError || employees.isError;
  const met = interviews.data ?? [];
  const people = employees.data ?? [];

  // A server that does not count interviews yet leaves a gap before "Hired". The records fill it.
  const stages = [...(funnel ?? [])];
  const hiredAt = stages.findIndex((s) => /^hired$/i.test(s.stage));
  if (hiredAt > 0 && interviews.data && !stages.some((s) => /interview/i.test(s.stage)))
    stages.splice(hiredAt, 0, { stage: "Interviewed", count: hiringCounts(met, [], ignored ? {} : range).interviewed });

  const c = hiringCounts(met, people, range);
  const proof = testAgainstWork(people);
  const ways = owner ? waysOfLeaving(people, range) : [];

  return (
    <section className="space-y-6" aria-labelledby="a-hiring">
      <h2 id="a-hiring" className="font-display font-extrabold text-h3 tracking-display">Hiring.</h2>
      {isOn("analytics") && <BarsPanel title="From sign-up to hire." sub={`${label}, people at each stage`} head="Stage" measure="People" loading={funnelLoading}
        rows={stages.map((s, i, list) => ({
          label: s.stage, value: s.count,
          note: i ? `${Math.round((s.count / (list[i - 1].count || 1)) * 100)}% of the stage before` : undefined,
        }))} />}
      {!(isOn("interviews") || isOn("employees")) ? null : failed ? (
        <EmptyState title="The interviews and employees did not load." action={<Button variant="outline" onClick={() => { void interviews.refetch(); void employees.refetch(); }}>Try again</Button>}>Check your connection.</EmptyState>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 md:gap-6">
            <StatCard title="Interviews held" value={loading ? "—" : c.held.toLocaleString()} description={range.label} />
            <StatCard title="Came to interview" value={c.came == null ? "—" : `${c.came}%`} description={c.came == null ? "Nobody was expected in these dates" : c.missed ? `${c.missed} did not come` : "Everyone expected came"} />
            <StatCard title="Hired" value={loading ? "—" : c.hired.toLocaleString()} description={c.hired ? `${c.working} still working` : "By the day they started"} />
            <StatCard title="Left the job" value={loading ? "—" : c.left.toLocaleString()} description={range.label} />
          </div>
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <BarsPanel title="Test score and work." head="Test score" measure="Rating at work" max={5} format={outOfFive} loading={loading}
              className="xl:col-span-2" empty={["Nobody has been rated at work yet.", "Rate an employee's character, and their rating is set beside their test score here."]}
              sub="All time. The average rating at work of people hired, by how they scored on the same trait"
              rows={proof.bands.map((b) => ({ label: b.label, value: b.value, note: count(b.ratings, "rating", "ratings") }))}
              foot={!!proof.people && (proof.people < ENOUGH
                ? <span>{count(proof.people, "person", "people")} rated so far. Wait for {ENOUGH} before judging the test by this.</span>
                : <span>{proof.people.toLocaleString()} people rated. If the test works, the rating falls with the score.</span>)} />
            <BarsPanel title="How interviews ended." sub={range.label} head="Outcome" measure="Interviews" loading={loading} rows={interviewEnds(met, range)} />
            <BarsPanel title="Character at work." sub="All time, everyone's latest ratings" head="Trait" measure="Rating" max={5} format={outOfFive} loading={loading}
              empty={["Nobody has been rated at work yet.", "Ratings are added on each employee's record."]}
              rows={traitsAtWork(people).map((t) => ({ label: t.label, value: t.value, note: count(t.people, "person", "people") }))}
              foot={<Link to="/admin/employees" className="font-semibold text-primary hover:underline underline-offset-4">View all employees</Link>} />
            {!!ways.length && <BarsPanel title="How people left." className="xl:col-span-2" sub={`${range.label}. Only owners see this`} head="Way" measure="People" rows={ways} />}
          </div>
        </>
      )}
    </section>
  );
};
