import { useState } from "react";
import { useAttemptAnswers, useCandidateAttempts, useCandidateSkills, type AnswerReviewRow, type CandidateAttempt, type IntegrityFlag } from "../../hooks/useCandidates";
import { useCandidateHistory } from "../../hooks/useCandidateRecord";
import { formatDate, formatDateTime } from "../../lib/format";
import { isOn } from "../../lib/features";
import { duration, percent } from "../../lib/pipeline";
import { ArrowLeft, FlatIcon, traitIcon } from "../brand/icons";
import { LoadingBlock } from "../brand/Loader";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Checkbox } from "../ui/checkbox";
import { H } from "./RecordParts";
import { formatPercent } from "../../lib/percent";

/** The tests a candidate took: how they did on each trait, each attempt, and the answers behind it. */
export const CandidateTests = ({ id, attempt }: { id: string; attempt?: string | null }) => {
  const [open, setOpen] = useState(attempt ?? null);
  const { data: skills, isLoading: a } = useCandidateSkills(id);
  const { data: attempts, isLoading: b, error } = useCandidateAttempts(id);
  const { data: past } = useCandidateHistory(id);
  if (open) return <Answers attempt={open} onBack={() => setOpen(null)} />;
  if (a || b) return <LoadingBlock className="h-72 rounded-card" label="Loading the tests" />;
  return (
    <div className="space-y-8">
      <Figures of={[["Tests", skills?.total_assessments ?? 0], ["Pass rate", percent(skills?.pass_rate ?? 0)], ["Average", percent(skills?.avg_score ?? 0)]]} />
      {!!skills?.skills?.length && (
        <section className="space-y-4"><H>Traits.</H>
          <div className="grid sm:grid-cols-2 gap-x-8 gap-y-4">{skills.skills.map((s) => <Meter key={s.skill_id} label={s.skill_name} value={s.message ? undefined : s.percentage} />)}</div>
        </section>
      )}
      <section className="space-y-3"><H>Tests taken.</H>
        {error ? <p role="alert" className="text-destructive">The tests did not load. {error.message}</p>
          : !attempts?.length ? <p className="text-foreground-secondary">No test yet.</p>
          : <ul className="divide-y divide-border border-y border-border">{attempts.map((t) => <Attempt key={t._id} attempt={t} onOpen={() => setOpen(t._id)} />)}</ul>}
      </section>
      {isOn("candidateRecord") && <section className="space-y-3"><H>Courses finished.</H>
        {!past?.courses?.length ? <p className="text-foreground-secondary">None on record.</p> : (
          <ul className="divide-y divide-border border-y border-border">
            {past.courses.map((p) => (
              <li key={p._id} className="py-3 flex items-center gap-3">
                <FlatIcon name={traitIcon(p.trait)} className="w-10 h-10" />
                <div className="flex-1"><p className="font-semibold">{p.title}</p><p className="text-sm text-muted-foreground">{p.trait}, {formatDate(p.completed_at)}</p></div>
                <span className="font-semibold tabular-nums">{formatPercent(p.score)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>}
    </div>
  );
};

const Figures = ({ of }: { of: [string, string | number][] }) => (
  <dl className="flex flex-wrap gap-x-10 gap-y-4 border-b border-border pb-5">
    {of.map(([k, v]) => <div key={k}><dt className="text-sm text-muted-foreground">{k}</dt><dd className="font-display font-extrabold text-h4 tracking-display tabular-nums mt-1">{v}</dd></div>)}
  </dl>
);

const Meter = ({ label, value }: { label: string; value?: number }) => (
  <div>
    <div className="flex justify-between gap-3 text-sm"><span className="font-semibold">{label}</span><span className="tabular-nums text-foreground-secondary">{value == null ? "Not tested" : formatPercent(value, 0)}</span></div>
    <div className="h-2 mt-2 rounded-full bg-muted overflow-hidden"><div className="h-full rounded-full bg-primary" style={{ width: `${value ?? 0}%` }} /></div>
  </div>
);

const Attempt = ({ attempt: t, onOpen }: { attempt: CandidateAttempt; onOpen: () => void }) => (
  <li className="py-4 flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
    <div className="space-y-1">
      <p className="font-semibold">{t.department_name ?? "Unknown department"}</p>
      <p className="text-sm text-muted-foreground">{t.submitted_at ? [formatDateTime(t.submitted_at), t.time_taken_seconds != null && `took ${duration(t.time_taken_seconds)}`].filter(Boolean).join(", ") : `Started ${formatDateTime(t.started_at ?? undefined)}`}</p>
      {t.integrity?.flagged && <p className="text-sm text-foreground-secondary">To check: {t.integrity.reasons.join(", ")}</p>}
      {t.can_review && <button type="button" onClick={onOpen} className="min-h-11 text-sm font-semibold text-primary hover:underline underline-offset-4">See the answers</button>}
    </div>
    <div className="flex items-center gap-3">
      {t.percentage != null && <span className="font-semibold tabular-nums">{percent(t.percentage)}</span>}
      {t.result ? <Badge variant={t.result === "pass" ? "success" : "destructive"}>{t.result === "pass" ? "Passed" : "Not passed"}</Badge> : <Badge variant="outline">{t.status === "in_progress" ? "In progress" : "Ran out of time"}</Badge>}
    </div>
  </li>
);

const Answers = ({ attempt, onBack }: { attempt: string; onBack: () => void }) => {
  const { data, isLoading, error } = useAttemptAnswers(attempt);
  const [wrongOnly, setWrongOnly] = useState(false);
  const back = <Button variant="ghost" size="sm" className="-ml-2" onClick={onBack}><ArrowLeft className="w-4 h-4" /> All tests</Button>;
  if (isLoading) return <LoadingBlock className="h-72 rounded-card" label="Loading the answers" />;
  if (error || !data) return <div className="space-y-4">{back}<p role="alert" className="text-destructive">The answers did not load. {error?.message}</p></div>;
  const { attempt: t, totals } = data;
  const shown = wrongOnly ? data.answers.filter((a) => !a.is_correct) : data.answers;
  return (
    <div className="space-y-6">
      {back}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><H>{t.department.department_name ?? "Test"}.</H><p className="text-sm text-muted-foreground mt-1">{formatDateTime(t.submitted_at ?? undefined)}</p></div>
        <Badge variant={t.result === "pass" ? "success" : "destructive"}>{t.result === "pass" ? "Passed" : "Not passed"}</Badge>
      </div>
      <Figures of={[["Score", percent(t.percentage)], ["Right", `${totals.correct} of ${totals.questions}`], ["Answered", totals.answered], ["Time taken", duration(t.time_taken_seconds)]]} />
      {!!t.pass_mark && <p className="text-sm text-muted-foreground">The pass mark was {formatPercent(t.pass_mark)} when this was sent in.</p>}
      <Conduct of={t.integrity} />
      <label className="flex items-center gap-3 min-h-11 cursor-pointer"><Checkbox checked={wrongOnly} onCheckedChange={(v) => setWrongOnly(v === true)} /><span>Show only the wrong answers</span></label>
      {!shown.length ? <p className="text-foreground-secondary">No wrong answers.</p>
        : <ol className="divide-y divide-border border-y border-border">{shown.map((a) => <Answer key={a.number} of={a} />)}</ol>}
    </div>
  );
};

/** What the test recorded while it was taken. Something to weigh, never a fail by itself. */
const Conduct = ({ of: c }: { of?: IntegrityFlag }) => {
  if (!c) return null;
  if (!c.recorded) return <p className="text-sm text-muted-foreground">Tab switches were not recorded for this test.</p>;
  const times = (n: number) => `${n} time${n === 1 ? "" : "s"}`;
  const seen = ([["switched tab", c.tab_switches], ["left the window", c.blur_count], ["tried to paste", c.paste_attempts]] as const).filter(([, n]) => n > 0).map(([did, n]) => `${did} ${times(n)}`).join(", ");
  // The server's reasons often say the same as the counts, so only what they add is listed.
  const more = c.reasons.filter((r) => !seen.includes(r.toLowerCase()));
  return (
    <div className="rounded-control bg-accent p-4 space-y-1">
      <p className="font-semibold">{c.flagged ? "To check." : "Nothing to check."}</p>
      <p className="text-sm text-foreground-secondary">{seen ? `${seen[0].toUpperCase()}${seen.slice(1)}.` : "Did not switch tab, leave the window or paste."}</p>
      {c.flagged && <>{!!more.length && <ul className="list-disc pl-5 text-sm text-foreground-secondary">{more.map((r) => <li key={r}>{r}</li>)}</ul>}<p className="text-sm text-muted-foreground">Weigh this with the rest. It does not fail anyone.</p></>}
    </div>
  );
};

const Answer = ({ of: q }: { of: AnswerReviewRow }) => (
  <li className="py-5 space-y-3">
    <div className="flex items-start justify-between gap-4">
      <p className="text-sm text-muted-foreground">Question {q.number}{q.skill_name && `, ${q.skill_name}`}{q.time_spent_seconds != null && `, took ${duration(q.time_spent_seconds)}`}</p>
      <Badge variant={q.is_correct ? "success" : "destructive"}>{q.is_correct ? "Right" : q.late ? "Too late" : q.answered ? "Wrong" : "Not answered"}</Badge>
    </div>
    {q.scenario && q.scenario.trim() !== q.question_text?.trim() && <p className="text-foreground-secondary whitespace-pre-line">{q.scenario}</p>}
    <p className="font-semibold whitespace-pre-line">{q.question_text}</p>
    <ul className="space-y-2">
      {q.options.map((o) => {
        const theirs = o.option_id === q.selected_option_id, right = o.option_id === q.correct_option_id;
        return (
          <li key={o.option_id} className={`rounded-control border px-4 py-2.5 flex items-start justify-between gap-4 ${theirs ? "border-border-strong bg-accent" : "border-border"}`}>
            <span>{o.content}</span>
            {(theirs || right) && <span className="shrink-0 text-sm font-semibold">{theirs && right ? "Their answer, right" : theirs ? "Their answer" : "Right answer"}</span>}
          </li>
        );
      })}
    </ul>
  </li>
);
