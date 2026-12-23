import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useAdminPermissions } from "../../lib/adminLevel";
import { useDismissal, useEmployee } from "../../hooks/useHiring";
import type { Employee, Entry } from "../../interface/hiring.interface";
import { formatDate, formatDateTime } from "../../lib/format";
import { GROUND, LEAVING, RATING, atWork } from "../../lib/hiring";
import { ActionMenu } from "../brand/ActionMenu";
import { EmptyState } from "../brand/EmptyState";
import { ArrowLeft, FlatIcon, Icon, traitIcon } from "../brand/icons";
import { Loader, LoadingBlock } from "../brand/Loader";
import { Button } from "../ui/button";
import { CandidateRecord } from "./CandidateRecord";
import { CorrectionForm, LeavingForm, PromotionForm, ReviewForm } from "./EmployeeForms";
import { Rating, WorkStanding } from "./EmployeesModule";
import { RatingList } from "./Form";
import { formatPercent } from "../../lib/percent";

type Adding = "review" | "promotion" | "leaving" | { correct: Entry };
const H = ({ children }: { children: React.ReactNode }) => <h2 className="font-display font-extrabold text-h4 tracking-display">{children}</h2>;

/** One person at work: their character beside their test, and everything that happened, newest first. */
const EmployeeRecord = () => {
  const { id } = useParams();
  const { data: e, isLoading, refetch } = useEmployee(id);
  const { level, canManageHiring } = useAdminPermissions();
  const owner = level === "owner";
  const [adding, setAdding] = useState<Adding | null>(null);
  const [candidate, setCandidate] = useState(false);
  const done = () => setAdding(null);
  const back = <Link to="/admin/employees" className="inline-flex items-center gap-2 min-h-11 font-semibold text-muted-foreground hover:text-foreground"><ArrowLeft className="w-4 h-4" /> Back to employees</Link>;

  if (isLoading) return <Loader label="Opening the record" />;
  if (!e) return <div className="space-y-4">{back}<EmptyState title="This record did not open." action={<Button variant="outline" onClick={() => refetch()}>Try again</Button>}>It may not be on record, or the connection dropped.</EmptyState></div>;

  return (
    <div className="space-y-6">
      <div>
        {back}
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between mt-1">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-3"><h1 className="font-display font-extrabold text-h2 tracking-display leading-display">{e.candidate.full_name}</h1><WorkStanding of={e} /></div>
            <p className="text-muted-foreground mt-2">{[e.job_title, e.employer_name].filter(Boolean).join(" at ")}, {formatDate(e.started_on)} to {e.ended_on ? formatDate(e.ended_on) : "now"}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {canManageHiring && !e.ended_on && <Button onClick={() => setAdding("review")}>Rate their character</Button>}
            <ActionMenu label={`More for ${e.candidate.full_name}`} actions={[
              ...(canManageHiring && !e.ended_on ? [
                { label: "Record a promotion", icon: "results", onSelect: () => setAdding("promotion") },
                { label: "Record that they left", icon: "signout", hint: "Resigned, contract ended or dismissed", onSelect: () => setAdding("leaving") },
              ] : []),
              { label: "Open the candidate record", icon: "profile", hint: "CV, tests and applications", apart: canManageHiring && !e.ended_on, onSelect: () => setCandidate(true) },
            ]} />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 items-start xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <Character of={e} />
        <section className="rounded-card bg-card shadow-resting p-6 space-y-2">
          <H>On record.</H>
          <ol className="divide-y divide-border">
            {e.entries.map((x) => (
              <li key={x._id} className="py-5 space-y-3">
                <EntryBody entry={x} employee={e._id} owner={owner} />
                {x.corrections.map((c) => (
                  <div key={c._id} className="rounded-control bg-accent px-4 py-3">
                    <p className="font-semibold">Correction</p><p className="whitespace-pre-line break-words">{c.text}</p>
                    <p className="text-sm text-muted-foreground mt-1">{c.by}, {formatDateTime(c.at)}</p>
                  </div>
                ))}
                <div className="flex flex-wrap items-center justify-between gap-x-4">
                  <p className="text-sm text-muted-foreground">Recorded by {x.by}, {formatDate(x.at)}</p>
                  {canManageHiring && (x.kind !== "left" || owner) && <button type="button" onClick={() => setAdding({ correct: x })} className="min-h-11 text-sm font-semibold text-primary hover:underline underline-offset-4">Add a correction</button>}
                </div>
              </li>
            ))}
          </ol>
        </section>
      </div>

      {adding === "review" && <ReviewForm employee={e} onClose={done} />}
      {adding === "promotion" && <PromotionForm employee={e} onClose={done} />}
      {adding === "leaving" && <LeavingForm employee={e} owner={owner} onClose={done} />}
      {adding && typeof adding === "object" && <CorrectionForm employee={e} entry={adding.correct} onClose={done} />}
      {candidate && <CandidateRecord of={e.candidate} start="hiring" onClose={() => setCandidate(false)} />}
    </div>
  );
};
export default EmployeeRecord;

const Character = ({ of: e }: { of: Employee }) => {
  const now = atWork(e.entries);
  const tested = new Map(e.test.map((t) => [t.trait.toLowerCase(), t]));
  const extra = e.entries.flatMap((x) => (x.kind === "review" ? x.ratings.map((r) => r.trait) : [])).filter((t) => !tested.has(t.toLowerCase()));
  const traits = [...e.test.map((t) => t.trait), ...new Map(extra.map((t) => [t.toLowerCase(), t])).values()];
  return (
    <section className="min-w-0 rounded-card bg-card shadow-resting p-6 space-y-5">
      <div className="flex flex-wrap items-baseline justify-between gap-3"><H>Character.</H><p className="text-lg"><Rating of={e} /></p></div>
      {!traits.length ? <p className="text-foreground-secondary">No test scores or ratings on record.</p> : (
        <div className="overflow-x-auto" role="region" aria-label="Character at work and in the test" tabIndex={0}>
          <table className="wv-table wv-table--rows">
            <thead><tr><th scope="col">Trait</th><th scope="col" className="wv-num">Test</th><th scope="col">At work</th></tr></thead>
            <tbody>
              {traits.map((trait) => {
                const r = now.get(trait.toLowerCase());
                const score = tested.get(trait.toLowerCase())?.percentage;
                return (
                  <tr key={trait}>
                    <td><span className="flex items-center gap-2 font-semibold"><FlatIcon name={traitIcon(trait)} className="w-6 h-6" /> {trait}</span></td>
                    <td className="wv-num">{formatPercent(score, 0)}</td>
                    <td>{!r ? <span className="text-muted-foreground">Not rated</span> : <><span className="font-semibold tabular-nums">{r.rating} of 5</span><span className="block text-sm text-muted-foreground">{RATING[r.rating - 1]}{r.before != null && r.before !== r.rating && <span className="whitespace-nowrap">, was {r.before}</span>}</span></>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-sm text-muted-foreground">The test is as it stood on the day of hiring. The rating is the average of the latest for each trait.</p>
    </section>
  );
};

const EntryBody = ({ entry: x, employee, owner }: { entry: Entry; employee: string; owner: boolean }) => {
  const head = (title: string) => <div className="flex flex-wrap items-baseline justify-between gap-x-4"><h3 className="font-semibold">{title}</h3><p className="text-sm text-muted-foreground">{formatDate(x.on)}</p></div>;
  if (x.kind === "hired") return head(`Hired as ${x.job_title}`);
  if (x.kind === "promotion") return <>{head(`Promoted to ${x.to}`)}<p className="text-foreground-secondary break-words">Was {x.from}. {x.reason}</p></>;
  if (x.kind === "review") return <>{head("Character rated")}{x.summary && <p className="text-foreground-secondary break-words">{x.summary}</p>}<RatingList ratings={x.ratings} /></>;
  return <>{head(x.way ? LEAVING[x.way] : "Left the job")}{x.note && <p className="text-foreground-secondary break-words">{x.note}</p>}{x.way === "dismissed" && owner && <DismissalPart id={employee} />}</>;
};

/** Why someone was dismissed. Shut until an owner asks, because each reading is logged. */
const DismissalPart = ({ id }: { id: string }) => {
  const [open, setOpen] = useState(false);
  const { data: d, isLoading, error, refetch } = useDismissal(id, open);
  if (!open) return <div className="space-y-2"><Button variant="outline" onClick={() => setOpen(true)}><Icon name="confidentiality" className="w-4 h-4" /> Read why</Button><p className="text-sm text-muted-foreground">For super admins only. Your name goes in the audit log when you open it.</p></div>;
  if (isLoading) return <LoadingBlock className="h-40 rounded-card" label="Opening the dismissal record" />;
  if (!d) return <div className="space-y-2"><p role="alert" className="text-destructive">{error?.message || "The record did not open."}</p><Button variant="outline" onClick={() => refetch()}>Try again</Button></div>;
  return (
    <dl className="space-y-4">
      {([["Reason", GROUND[d.ground] ?? d.ground], ["What happened", d.what_happened], ["Decided by", d.decided_by], ["The employee's own account", d.own_account ?? "They were asked and gave none."]] as const).map(([k, v]) => (
        <div key={k}><dt className="text-sm text-muted-foreground">{k}</dt><dd className="mt-0.5 whitespace-pre-line break-words">{v}</dd></div>
      ))}
    </dl>
  );
};
