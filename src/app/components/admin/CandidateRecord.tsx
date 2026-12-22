import { useState } from "react";
import { Link } from "react-router-dom";
import { FlatIcon, RotateCcw, Send, X, traitIcon } from "../brand/icons";
import { Loader, LoadingBlock } from "../brand/Loader";
import { safeUrl } from "../brand/RichContent";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "../ui/dialog";
import { useCandidateAssessmentHistory, useCandidateSkills } from "../../hooks/useCandidates";
import { useCandidateAnalysis, useCandidateHistory, useCandidateProfile } from "../../hooks/useCandidateRecord";
import type { AnalysisPoint, AnalysisSource, CandidateAnalysis } from "../../interface/ai.interface";
import { formatDate, formatDateTime } from "../../lib/format";
import { useEmployees, useInterviews } from "../../hooks/useHiring";
import { stageOf } from "../../lib/hiring";
import { fullPhone } from "../../lib/phone";
import { HiringFlow, type HiringStep } from "./HiringFlow";
import { InterviewStanding } from "./InterviewRecord";
import { PhoneLine } from "./PhoneForm";
import { CvViewer, type CvFile } from "./CvViewer";

export type RecordPane = "cv" | "analysis" | "history" | "profile";
export interface RecordOf {
  _id: string;
  full_name: string;
  email: string;
  phone?: string;
  cv?: CvFile | null;
  /** The job they were opened from, so the analysis can read them against it. */
  job?: { _id: string; job_title: string; employer_name?: string };
}

const PANES: { value: RecordPane; label: string }[] = [
  { value: "cv", label: "CV" }, { value: "analysis", label: "Analysis" }, { value: "history", label: "History" }, { value: "profile", label: "Profile" },
];

const initials = (name: string) => name.split(" ").map((n) => n[0]).join("").substring(0, 2).toUpperCase();

/** One candidate, whole: the CV on the left, and what the record says on the right. */
export const CandidateRecord = ({ of: who, start = "cv", onClose }: { of: RecordOf; start?: RecordPane; onClose: () => void }) => {
  const [pane, setPane] = useState<RecordPane>(start);
  const { data: profile, isLoading: profileLoading } = useCandidateProfile(who._id);
  // On a wide screen the CV is always open, so the right side needs its own pane.
  const side = pane === "cv" ? "analysis" : pane;
  const cv = profile?.cv ?? who.cv;
  // The page behind handed over the number it had when the record was opened.
  const [saved, setSaved] = useState<string>();
  const phones = [saved, who.phone, profile?.phone].filter((p): p is string => !!p?.trim());
  const phone = phones.find(fullPhone) ?? phones[0];

  const { data: interviews } = useInterviews();
  const { data: jobs } = useEmployees({ candidate: who._id });
  const coming = interviews?.find((i) => i.candidate._id === who._id && stageOf(i) !== "past");
  const [hiring, setHiring] = useState<HiringStep | null>(null);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-[min(1440px,calc(100vw-2rem))] w-full h-[94dvh] p-0 gap-0 rounded-card bg-card overflow-hidden grid-rows-[auto_auto_minmax(0,1fr)] lg:grid-rows-[auto_minmax(0,1fr)] [&>button:last-child]:hidden">
        <header className="flex flex-wrap items-center gap-4 border-b border-border px-6 py-4">
          <span className="w-11 h-11 rounded-full bg-accent text-primary flex items-center justify-center font-semibold shrink-0">{initials(who.full_name)}</span>
          <div className="min-w-0 flex-1">
            <DialogTitle className="font-display font-extrabold text-h4 tracking-display truncate leading-tight">{who.full_name}</DialogTitle>
            <DialogDescription className="truncate">{who.job ? `Applied for ${who.job.job_title}` : profile?.headline || who.email}</DialogDescription>
            <PhoneLine of={{ _id: who._id, full_name: who.full_name, phone }} onSaved={setSaved} />
          </div>
          {!!jobs?.length && <button type="button" onClick={() => setPane("history")} className="min-h-11 text-sm font-semibold text-primary hover:underline underline-offset-4">Has an employment record</button>}
          <div className="flex items-center gap-2 max-sm:w-full">
            {coming
              ? <Button onClick={() => setHiring({ step: "record", id: coming._id })} className="max-sm:flex-1">Open the interview</Button>
              : <Button onClick={() => setHiring({ step: "invite", candidate: { _id: who._id, full_name: who.full_name, email: who.email, phone }, job: who.job })} className="max-sm:flex-1"><Send className="w-4 h-4" /> Invite to interview</Button>}
            <DialogClose asChild><Button variant="outline" size="icon" aria-label="Close the record"><X className="w-4 h-4" /></Button></DialogClose>
          </div>
        </header>

        <nav aria-label="Parts of the record" className="lg:hidden flex gap-2 overflow-x-auto px-6 py-3 border-b border-border">
          {PANES.map((p) => <PaneButton key={p.value} label={p.label} on={pane === p.value} onClick={() => setPane(p.value)} />)}
        </nav>

        <div className="grid min-h-0 grid-rows-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
          <div className={`min-h-0 lg:border-r border-border ${pane === "cv" ? "" : "max-lg:hidden"}`}>
            {profileLoading && !cv ? <Loader label="Looking for the CV" /> : <CvViewer cv={cv} name={who.full_name} />}
          </div>
          <div className={`min-h-0 flex flex-col ${pane === "cv" ? "max-lg:hidden" : ""}`}>
            <nav aria-label="Beside the CV" className="max-lg:hidden flex items-center gap-2 px-6 py-3 min-h-14 border-b border-border">
              {PANES.slice(1).map((p) => <PaneButton key={p.value} label={p.label} on={side === p.value} onClick={() => setPane(p.value)} />)}
            </nav>
            <div className="flex-1 min-h-0 overflow-y-auto p-6" tabIndex={0}>
              {side === "analysis" && <Analysis id={who._id} job={who.job} hasCv={!!cv} />}
              {side === "history" && <History id={who._id} />}
              {side === "profile" && <Profile id={who._id} />}
            </div>
          </div>
        </div>
        {hiring && <HiringFlow start={hiring} onClose={() => setHiring(null)} />}
      </DialogContent>
    </Dialog>
  );
};

const PaneButton = ({ label, on, onClick }: { label: string; on: boolean; onClick: () => void }) => (
  <button type="button" className="wv-filter shrink-0" aria-pressed={on} onClick={onClick}>{label}</button>
);

const H = ({ children }: { children: React.ReactNode }) => <h3 className="font-display font-extrabold text-h4 tracking-display">{children}</h3>;
const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

// ---- Analysis ----

const SOURCE: Record<AnalysisSource, string> = { cv: "CV", tests: "Tests", history: "History", profile: "Profile" };

const readFrom = ({ read }: CandidateAnalysis) => {
  const parts = [read.cv && "the CV", read.tests && plural(read.tests, "test"), read.applications && plural(read.applications, "application"), read.courses && plural(read.courses, "course")].filter((x): x is string => !!x);
  return parts.length < 2 ? parts.join("") : `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
};

const Analysis = ({ id, job, hasCv }: { id: string; job?: RecordOf["job"]; hasCv: boolean }) => {
  const { saved, write } = useCandidateAnalysis(id, job?._id);
  const a = saved.data;
  if (saved.isLoading) return <LoadingBlock className="h-72 rounded-card" label="Looking for an analysis" />;
  if (write.isPending) return <Loader label="Reading the record" hint="This can take a minute. You can go on reading the CV." />;
  const failed = write.error && <p role="alert" className="text-destructive">{write.error.message}</p>;
  if (!a) {
    return (
      <div className="space-y-4 max-w-prose">
        <H>No analysis yet.</H>
        <p className="text-foreground-secondary">
          The AI reads {hasCv ? "the CV, " : ""}the test results, past applications and courses, then says what they show and what to ask{job ? `, against the ${job.job_title} job` : ""}. It does not say who to hire.
        </p>
        <p className="text-sm text-muted-foreground">This sends the record{hasCv ? " and the CV" : ""} to the AI service.</p>
        {saved.error && <p role="alert" className="text-destructive">The saved analysis did not load. {saved.error.message}</p>}
        {failed}
        <Button variant="outline" onClick={() => write.mutate()}>Analyse this candidate</Button>
      </div>
    );
  }
  return (
    <div className="space-y-8">
      <div className="rounded-control bg-accent p-4 space-y-1">
        <p className="wv-label">{a.sample ? "Sample analysis, not written by AI" : "Written by AI"}</p>
        <p className="text-sm text-foreground-secondary">From {readFrom(a) || "the record"}, {formatDateTime(a.written_at)}. Check it before you decide.{!a.read.cv && hasCv ? " The CV could not be read." : ""}</p>
      </div>
      <p className="text-lead leading-relaxed">{a.summary}</p>
      <Points title="What the record shows." points={a.strengths} />
      {!!a.requirements.length && (
        <section className="space-y-3">
          <H>Against the job.</H>
          <ul className="divide-y divide-border border-y border-border">
            {a.requirements.map((r) => (
              <li key={r.requirement} className="py-3 flex items-start justify-between gap-4">
                <div><p className="font-semibold">{r.requirement}</p><p className="text-sm text-foreground-secondary mt-1">{r.evidence}</p></div>
                <Badge variant="outline" className="shrink-0">{r.found === "yes" ? "Found" : r.found === "partly" ? "In part" : "Not found"}</Badge>
              </li>
            ))}
          </ul>
        </section>
      )}
      <Points title="To check." points={a.checks} />
      {!!a.questions.length && (
        <section className="space-y-3">
          <H>To ask at interview.</H>
          <ol className="list-decimal pl-5 space-y-3">
            {a.questions.map((q) => <li key={q.question}><p className="font-semibold">{q.question}</p><p className="text-sm text-foreground-secondary mt-1">{q.reason}</p></li>)}
          </ol>
        </section>
      )}
      {!!a.training.length && (
        <section className="space-y-3">
          <H>Training that would help.</H>
          <ul className="space-y-3">
            {a.training.map((t) => (
              <li key={t.trait} className="flex items-start gap-3">
                <FlatIcon name={traitIcon(t.trait)} className="w-10 h-10" />
                <div><p className="font-semibold">{t.trait}</p><p className="text-sm text-foreground-secondary">{t.reason}</p></div>
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="border-t border-border pt-5 space-y-3">
        {failed}
        <Button variant="outline" onClick={() => write.mutate()}><RotateCcw className="w-4 h-4" /> Write it again</Button>
      </div>
    </div>
  );
};

const Points = ({ title, points }: { title: string; points: AnalysisPoint[] }) => !points.length ? null : (
  <section className="space-y-3">
    <H>{title}</H>
    <ul className="divide-y divide-border border-y border-border">
      {points.map((p) => (
        <li key={p.point} className="py-3 flex items-start justify-between gap-4">
          <div><p className="font-semibold">{p.point}</p><p className="text-sm text-foreground-secondary mt-1">{p.evidence}</p></div>
          <Badge variant="outline" className="shrink-0">{SOURCE[p.source]}</Badge>
        </li>
      ))}
    </ul>
  </section>
);

// ---- History ----

const STATUS: Record<string, string> = { applied: "Applied", under_review: "Under review", shortlisted: "Shortlisted", interview: "Interview", hired: "Hired", rejected: "Not taken on" };

const Meter = ({ label, value }: { label: string; value?: number }) => (
  <div>
    <div className="flex justify-between gap-3 text-sm"><span className="font-semibold">{label}</span><span className="tabular-nums text-foreground-secondary">{value == null ? "Not tested" : `${Math.round(value)}%`}</span></div>
    <div className="h-2 mt-2 rounded-full bg-muted overflow-hidden"><div className="h-full rounded-full bg-primary" style={{ width: `${value ?? 0}%` }} /></div>
  </div>
);

const History = ({ id }: { id: string }) => {
  const { data: skills, isLoading: a } = useCandidateSkills(id);
  const { data: tests, isLoading: b } = useCandidateAssessmentHistory(id);
  const { data: past, isLoading: c } = useCandidateHistory(id);
  if (a || b || c) return <LoadingBlock className="h-72 rounded-card" label="Loading the history" />;
  return (
    <div className="space-y-8">
      <dl className="grid grid-cols-3 gap-4 border-b border-border pb-5">
        {([["Tests", skills?.total_assessments ?? 0], ["Pass rate", `${skills?.pass_rate ?? 0}%`], ["Average", `${skills?.avg_score ?? 0}%`]] as const).map(([k, v]) => (
          <div key={k}><dt className="text-sm text-muted-foreground">{k}</dt><dd className="font-display font-extrabold text-h3 tracking-display tabular-nums mt-1">{v}</dd></div>
        ))}
      </dl>
      {!!skills?.skills?.length && (
        <section className="space-y-4"><H>Traits.</H>
          <div className="grid sm:grid-cols-2 gap-x-8 gap-y-4">{skills.skills.map((s) => <Meter key={s.skill_id} label={s.skill_name} value={s.message ? undefined : s.percentage} />)}</div>
        </section>
      )}
      <Hiring id={id} />
      <section className="space-y-3"><H>Tests taken.</H>
        {!tests?.length ? <p className="text-foreground-secondary">No test yet.</p> : (
          <ul className="divide-y divide-border border-y border-border">
            {tests.map((t) => (
              <li key={`${t.department_name}-${t.date}`} className="py-4">
                <div className="flex items-start justify-between gap-4">
                  <div><p className="font-semibold">{t.department_name}</p><p className="text-sm text-muted-foreground">{formatDate(t.date)}{t.job_name ? `, for ${t.job_name}` : ""}</p></div>
                  <div className="flex items-center gap-3"><span className="font-semibold tabular-nums">{t.percentage}%</span><Badge variant={t.result === "pass" ? "success" : "destructive"}>{t.result === "pass" ? "Passed" : "Not passed"}</Badge></div>
                </div>
                {!!t.skills?.length && <p className="text-sm text-foreground-secondary mt-2">{t.skills.map((s) => `${s.skill_name} ${s.percentage}%`).join(", ")}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="space-y-3"><H>Applications.</H>
        {!past?.applications.length ? <p className="text-foreground-secondary">No applications.</p> : (
          <ul className="divide-y divide-border border-y border-border">
            {past.applications.map((p) => (
              <li key={p._id} className="py-3 flex items-start justify-between gap-4">
                <div><p className="font-semibold">{p.job_title}</p><p className="text-sm text-muted-foreground">{[p.employer_name, formatDate(p.applied_at)].filter(Boolean).join(", ")}</p></div>
                <Badge variant="outline">{STATUS[p.status] ?? p.status}</Badge>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="space-y-3"><H>Courses finished.</H>
        {!past?.courses.length ? <p className="text-foreground-secondary">None.</p> : (
          <ul className="divide-y divide-border border-y border-border">
            {past.courses.map((p) => (
              <li key={p._id} className="py-3 flex items-center gap-3">
                <FlatIcon name={traitIcon(p.trait)} className="w-10 h-10" />
                <div className="flex-1"><p className="font-semibold">{p.title}</p><p className="text-sm text-muted-foreground">{p.trait}, {formatDate(p.completed_at)}</p></div>
                <span className="font-semibold tabular-nums">{p.score}%</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};

/** What came after the tests: interviews, and jobs held. How a job ended is read in the employee record. */
const Hiring = ({ id }: { id: string }) => {
  const { data: interviews } = useInterviews();
  const { data: jobs } = useEmployees({ candidate: id });
  const met = (interviews ?? []).filter((i) => i.candidate._id === id).sort((x, y) => y.starts_at.localeCompare(x.starts_at));
  return (
    <>
      {!!jobs?.length && (
        <section className="space-y-3"><H>Employment.</H>
          <ul className="divide-y divide-border border-y border-border">{jobs.map((e) => (
            <li key={e._id} className="py-3 flex items-center justify-between gap-4">
              <div><p className="font-semibold">{[e.job_title, e.employer_name].filter(Boolean).join(" at ")}</p><p className="text-sm text-muted-foreground">{formatDate(e.started_on)} to {e.ended_on ? formatDate(e.ended_on) : "now"}</p></div>
              <Button asChild variant="outline" size="sm"><Link to={`/admin/employees/${e._id}`}>Open the record</Link></Button>
            </li>
          ))}</ul>
        </section>
      )}
      {!!met.length && (
        <section className="space-y-3"><H>Interviews.</H>
          <ul className="divide-y divide-border border-y border-border">{met.map((i) => (
            <li key={i._id} className="py-3 flex items-start justify-between gap-4">
              <div><p className="font-semibold">{i.job?.job_title ?? "No job in particular"}</p><p className="text-sm text-muted-foreground">{formatDateTime(i.starts_at)}, with {i.interviewer}</p>{i.outcome?.notes && <p className="text-sm text-foreground-secondary mt-1">{i.outcome.notes}</p>}</div>
              <InterviewStanding interview={i} />
            </li>
          ))}</ul>
        </section>
      )}
    </>
  );
};

// ---- Profile ----

const Profile = ({ id }: { id: string }) => {
  const { data: p, isLoading } = useCandidateProfile(id);
  if (isLoading) return <LoadingBlock className="h-72 rounded-card" label="Loading the profile" />;
  const links = [p?.linkedin ? { label: "LinkedIn", url: p.linkedin } : null, ...(p?.links ?? [])]
    .flatMap((l) => { const href = safeUrl(l?.url); return l && href ? [{ label: l.label || href, href }] : []; });
  if (!p || !(p.headline || p.about || p.experience.length || p.education.length || links.length)) {
    return <div className="space-y-2"><H>No profile yet.</H><p className="text-foreground-secondary">The candidate has not filled in their professional profile.</p></div>;
  }
  return (
    <div className="space-y-8">
      <div className="space-y-3">
        {p.headline && <H>{p.headline}</H>}
        {p.about && <p className="text-foreground-secondary leading-relaxed whitespace-pre-line">{p.about}</p>}
        {p.location && <p className="text-sm text-muted-foreground">{p.location}</p>}
        {!!links.length && <ul className="flex flex-wrap gap-x-5 gap-y-2">{links.map((l) => <li key={l.href}><a href={l.href} target="_blank" rel="noopener noreferrer" className="font-semibold text-primary hover:underline underline-offset-4">{l.label}</a></li>)}</ul>}
      </div>
      {!!p.experience.length && (
        <section className="space-y-3"><H>Work.</H>
          <ul className="divide-y divide-border border-y border-border">{p.experience.map((e, i) => (
            <li key={i} className="py-4"><p className="font-semibold">{e.role}</p><p className="text-sm text-muted-foreground">{[e.employer, [e.from, e.to].filter(Boolean).join(" to ")].filter(Boolean).join(", ")}</p>{e.summary && <p className="text-foreground-secondary mt-2">{e.summary}</p>}</li>
          ))}</ul>
        </section>
      )}
      {!!p.education.length && (
        <section className="space-y-3"><H>Study.</H>
          <ul className="divide-y divide-border border-y border-border">{p.education.map((e, i) => <li key={i} className="py-4"><p className="font-semibold">{e.course}</p><p className="text-sm text-muted-foreground">{[e.school, e.year].filter(Boolean).join(", ")}</p></li>)}</ul>
        </section>
      )}
    </div>
  );
};
