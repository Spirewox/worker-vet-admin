import { useState } from "react";
import { Link } from "react-router-dom";
import { useEmployees, useInterviews } from "../../hooks/useHiring";
import { useTransactions } from "../../hooks/usePayments";
import { isOn } from "../../lib/features";
import { nearDay } from "../../lib/format";
import { stageOf, timeOf } from "../../lib/hiring";
import { RATE_EVERY, waitingOn } from "../../lib/hiringStats";
import { FlatIcon } from "../brand/icons";
import { LoadingBlock } from "../brand/Loader";
import { Button } from "../ui/button";
import { Panel } from "./charts";
import { HiringFlow, type HiringStep } from "./HiringFlow";
import { InterviewStanding } from "./InterviewRecord";

const link = "font-semibold text-primary hover:underline underline-offset-4";
const COMING = "/admin/interviews";
const shortDay = (iso: string) => nearDay(iso) ?? new Date(iso).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });

/** What a person has to act on, whatever the dates are. Nothing is listed that is already done. */
export const NeedsAttention = () => {
  const interviews = useInterviews();
  const employees = useEmployees();
  const payments = useTransactions({ status: "pending" });
  const w = waitingOn(interviews.data ?? [], employees.data ?? []);
  const say = (n: number, one: string, many: string) => (n === 1 ? one : many);
  const rows = [
    { icon: "communication", count: w.noPhone, text: say(w.noPhone, "person to interview has no phone number we can call", "people to interview have no phone number we can call"), to: `${COMING}?needs=phone` },
    { icon: "calendar", count: w.otherTime, text: say(w.otherTime, "candidate wants another interview time", "candidates want another interview time"), to: `${COMING}?reply=other_time` },
    { icon: "invitation", count: w.noLink, text: say(w.noLink, "interview coming up has no link yet", "interviews coming up have no link yet"), to: `${COMING}?needs=link` },
    { icon: "recorded", count: w.outcome, text: say(w.outcome, "interview outcome to record", "interview outcomes to record"), to: `${COMING}?stage=waiting` },
    { icon: "tracking", count: w.undecided, text: say(w.undecided, "interviewed candidate to decide on", "interviewed candidates to decide on"), to: `${COMING}?stage=past&result=undecided` },
    // Without the employees, everyone would look as if their record were missing.
    { icon: "company", count: employees.data ? w.toHire : 0, text: say(w.toHire, "person to hire has no employee record yet", "people to hire have no employee record yet"), to: `${COMING}?stage=past&result=hire` },
    { icon: "results", count: w.toRate, text: say(w.toRate, `employee not rated in ${RATE_EVERY} days`, `employees not rated in ${RATE_EVERY} days`), to: "/admin/employees?rated=due" },
    { icon: "subscription", count: payments.data?.length ?? 0, text: say(payments.data?.length ?? 0, "payment waiting", "payments waiting"), to: "/admin/payments?status=pending" },
  ].filter((r) => r.count && isOn(r.icon === "subscription" ? "payments" : r.icon === "results" ? "employees" : "interviews"));
  const missing = [interviews.isError && "interviews", employees.isError && "employees", payments.isError && "payments"].filter(Boolean);
  const loading = interviews.isLoading || employees.isLoading || payments.isLoading;

  return (
    <Panel title="Needs attention." sub="As things stand today"
      foot={!!missing.length && <span role="status">The {missing.join(" and ")} did not load, so something may be missing here.</span>}>
      {loading ? <LoadingBlock className="h-56 rounded-control" label="Checking what needs attention" />
        : !rows.length ? !missing.length && <p className="text-muted-foreground">Nothing is waiting for you today.</p>
        : (
          <ul className="wv-list">
            {rows.map((r) => (
              <li key={r.icon}>
                <FlatIcon name={r.icon} className="w-10 h-10" />
                <span className="min-w-0"><span className="font-semibold text-foreground tabular-nums">{r.count.toLocaleString()}</span> {r.text}</span>
                <span className="wv-list__end"><Link to={r.to} className={`${link} inline-flex min-h-11 items-center`} aria-label={`Open: ${r.count} ${r.text}`}>Open</Link></span>
              </li>
            ))}
          </ul>
        )}
    </Panel>
  );
};

/** The next interviews, each one a press away. */
export const ComingUp = () => {
  const { data, isLoading, isError, refetch } = useInterviews();
  const [flow, setFlow] = useState<HiringStep | null>(null);
  const coming = (data ?? []).filter((i) => stageOf(i) === "coming").sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  const next = coming.slice(0, 5);

  return (
    <Panel title="Interviews coming up." sub={coming.length > next.length ? `The next ${next.length} of ${coming.length}` : "Soonest first"}
      foot={!!coming.length && <Link to={COMING} className={link}>View all interviews</Link>}>
      {isLoading ? <LoadingBlock className="h-56 rounded-control" label="Loading interviews" />
        : isError ? <><p className="text-muted-foreground">The interviews did not load. Check your connection.</p><Button variant="outline" className="mt-4" onClick={() => refetch()}>Try again</Button></>
        : !next.length ? <><p className="text-muted-foreground">No interviews coming up.</p><Button variant="outline" className="mt-4" onClick={() => setFlow({ step: "invite" })}>Invite to interview</Button></>
        : (
          <ul className="wv-list">
            {next.map((i) => (
              <li key={i._id}>
                <span className="w-18 sm:w-24 shrink-0"><span className="block font-semibold text-foreground tabular-nums">{timeOf(i.starts_at)}</span><span className="block text-sm text-muted-foreground">{shortDay(i.starts_at)}</span></span>
                <span className="min-w-0 flex-1 space-y-1">
                  <span className="flex flex-wrap items-center gap-x-3 gap-y-1"><span className="font-semibold text-foreground">{i.candidate.full_name}</span><InterviewStanding interview={i} /></span>
                  <span className="block text-sm text-muted-foreground break-words">{i.job ? [i.job.job_title, i.job.employer_name].filter(Boolean).join(" at ") : "No job in particular"}</span>
                </span>
                <span className="wv-list__end"><Button variant="outline" size="sm" onClick={() => setFlow({ step: "record", id: i._id })} aria-label={`Open the interview with ${i.candidate.full_name}`}>Open</Button></span>
              </li>
            ))}
          </ul>
        )}
      {flow && <HiringFlow start={flow} onClose={() => setFlow(null)} />}
    </Panel>
  );
};
