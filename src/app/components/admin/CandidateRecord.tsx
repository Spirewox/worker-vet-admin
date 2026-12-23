import { useState } from "react";
import { FlatIcon, RotateCcw, Send, X, traitIcon } from "../brand/icons";
import { Loader, LoadingBlock } from "../brand/Loader";
import { safeUrl } from "../brand/RichContent";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "../ui/dialog";
import { useCandidateApplications } from "../../hooks/useCandidates";
import { useCandidateAnalysis, useCandidateProfile } from "../../hooks/useCandidateRecord";
import type { AnalysisPoint, AnalysisSource, CandidateAnalysis } from "../../interface/ai.interface";
import { formatDateTime } from "../../lib/format";
import { useAdminPermissions } from "../../lib/adminLevel";
import { AVAILABILITY_LABEL, EDUCATION_LABEL, formatExperience, formatNaira, mergeFacts, safeLinkedIn, type CandidateProfileFacts } from "../../lib/candidateProfile";
import { MOVES } from "../../lib/pipeline";
import { useEmployees, useInterviews } from "../../hooks/useHiring";
import { stageOf } from "../../lib/hiring";
import { fullPhone } from "../../lib/phone";
import { isOn } from "../../lib/features";
import { HiringFlow, type HiringStep } from "./HiringFlow";
import { CandidateHiring } from "./CandidateHiring";
import { CandidateTests } from "./CandidateTests";
import { InviteForm } from "./hiring/InviteForm";
import { StageFlow } from "./hiring/Stage";
import { H } from "./RecordParts";
import { PhoneLine } from "./PhoneForm";
import { CvViewer, type CvFile } from "./CvViewer";

export type RecordPane = "cv" | "analysis" | "tests" | "hiring" | "profile";
export interface RecordOf extends CandidateProfileFacts {
  _id: string;
  full_name: string;
  email: string;
  phone?: string | null;
  cv?: CvFile | null;
  /** The job they were opened from, so the analysis can read them against it. */
  job?: { _id: string; job_title: string; employer_name?: string };
}

const PANES: { value: RecordPane; label: string }[] = ([
  { value: "cv", label: "CV" }, { value: "analysis", label: "Analysis" }, { value: "tests", label: "Tests" }, { value: "hiring", label: "Hiring" }, { value: "profile", label: "Profile" },
] as const).filter((p) => p.value !== "analysis" || isOn("aiAnalysis"));
/** A pane that is not shown opens as the first one beside the CV. */
const shown = (pane: RecordPane): RecordPane => (PANES.some((p) => p.value === pane) ? pane : PANES[1].value);

const initials = (name: string) => name.split(" ").map((n) => n[0]).join("").substring(0, 2).toUpperCase();

/** One candidate, whole: the CV on the left, and what the record says on the right. */
export const CandidateRecord = ({ of: who, start = "cv", attempt, onClose }: { of: RecordOf; start?: RecordPane; /** A test to open at its answers. */ attempt?: string | null; onClose: () => void }) => {
  const [pane, setPane] = useState<RecordPane>(() => shown(start));
  const { data: profile, isLoading: profileLoading } = useCandidateProfile(who._id);
  // On a wide screen the CV is always open, so the right side needs its own pane.
  const side = pane === "cv" ? PANES[1].value : pane;
  const cv = profile?.cv ?? who.cv;
  // The page behind handed over the number it had when the record was opened.
  const [saved, setSaved] = useState<string>();
  const phones = [saved, who.phone, profile?.phone].filter((p): p is string => !!p?.trim());
  const phone = phones.find(fullPhone) ?? phones[0];

  const { data: interviews } = useInterviews();
  const { data: jobs } = useEmployees({ candidate: who._id });
  const coming = interviews?.find((i) => i.candidate._id === who._id && stageOf(i) !== "past");
  const [hiring, setHiring] = useState<HiringStep | null>(null);
  const [moving, setMoving] = useState(false);
  const [asking, setAsking] = useState(false);
  const { canManageHiring } = useAdminPermissions();
  const { data: applications } = useCandidateApplications(who._id);
  const person = { _id: who._id, full_name: who.full_name, email: who.email, phone };
  // An interview belongs to an application. With none, the way in is an invitation to a job.
  const mine = applications?.filter((a) => a.job && (!who.job || a.job._id === who.job._id)) ?? [];
  const ready = mine.find((a) => a.status === "interview");
  const movable = mine.filter((a) => a.job && MOVES[a.status].includes("interview"));
  // With two or more, the Hiring part is where to choose which one.
  const next = ready ?? (movable.length === 1 ? movable[0] : undefined);
  const forJob = who.job ?? next?.job;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-[min(1440px,calc(100vw-2rem))] w-full h-[94dvh] p-0 gap-0 rounded-card bg-card overflow-hidden grid-cols-[minmax(0,1fr)] grid-rows-[auto_auto_minmax(0,1fr)] lg:grid-rows-[auto_minmax(0,1fr)] [&>button:last-child]:hidden">
        <header className="flex flex-wrap items-center gap-4 border-b border-border px-6 py-4">
          <span className="w-11 h-11 rounded-full bg-accent text-primary flex items-center justify-center font-semibold shrink-0">{initials(who.full_name)}</span>
          <div className="min-w-0 flex-1">
            <DialogTitle className="font-display font-extrabold text-h4 tracking-display truncate leading-tight">{who.full_name}</DialogTitle>
            <DialogDescription className="truncate">{who.job ? `Applied for ${who.job.job_title}` : profile?.headline || who.email}</DialogDescription>
            <PhoneLine of={{ _id: who._id, full_name: who.full_name, phone }} onSaved={setSaved} />
          </div>
          {!!jobs?.length && <button type="button" onClick={() => setPane("hiring")} className="min-h-11 text-sm font-semibold text-primary hover:underline underline-offset-4">Has an employment record</button>}
          <div className="flex items-center gap-2 max-sm:w-full">
            {coming ? <Button onClick={() => setHiring({ step: "record", id: coming._id })} className="max-sm:flex-1">Open the interview</Button>
              : !canManageHiring || !applications ? null
              : ready ? isOn("interviews") && <Button onClick={() => setHiring({ step: "invite", candidate: person, job: forJob })} className="max-sm:flex-1">Set the interview</Button>
              : next ? <Button onClick={() => setMoving(true)} className="max-sm:flex-1"><Send className="w-4 h-4" /> Invite to interview</Button>
              : <Button onClick={() => setAsking(true)} className="max-sm:flex-1"><Send className="w-4 h-4" /> Invite to a job</Button>}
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
              {side === "tests" && <CandidateTests id={who._id} attempt={attempt} />}
              {side === "hiring" && <CandidateHiring who={person} />}
              {side === "profile" && <Profile id={who._id} facts={who} />}
            </div>
          </div>
        </div>
        {hiring && <HiringFlow start={hiring} onClose={() => setHiring(null)} />}
        {moving && next && <StageFlow move={{ application: next._id, to: "interview", candidate: person, job: forJob }} onClose={() => setMoving(false)} />}
        {asking && <InviteForm to={[person]} onClose={() => setAsking(false)} />}
      </DialogContent>
    </Dialog>
  );
};

const PaneButton = ({ label, on, onClick }: { label: string; on: boolean; onClick: () => void }) => (
  <button type="button" className="wv-filter shrink-0" aria-pressed={on} onClick={onClick}>{label}</button>
);

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

// ---- Analysis ----

const SOURCE: Record<AnalysisSource, string> = { cv: "CV", tests: "Tests", history: "History", profile: "Profile" };

const readFrom = ({ read }: CandidateAnalysis) => {
  const parts = [read.cv && "the CV", read.tests && plural(read.tests, "test"), read.applications && plural(read.applications, "application"), read.courses && plural(read.courses, "course")].filter((x): x is string => !!x);
  return parts.length < 2 ? parts.join("") : `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
};

const Analysis = ({ id, job, hasCv }: { id: string; job?: RecordOf["job"]; hasCv: boolean }) => {
  const { saved, write } = useCandidateAnalysis(id, job?._id);
  // Spec 7 S5: running the AI needs a recruiter or owner (the server checks too); viewers read what is saved.
  const { canManageHiring: canRun } = useAdminPermissions();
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
        {canRun && <p className="text-sm text-muted-foreground">This sends the test results, applications, courses and professional profile{hasCv ? " and the CV" : ""} to the AI service. Name, contact details, personal details and employment records are never sent.</p>}
        {saved.error && <p role="alert" className="text-destructive">The saved analysis did not load. {saved.error.message}</p>}
        {failed}
        {canRun ? <Button variant="outline" onClick={() => write.mutate()}>Analyse this candidate</Button> : <p className="text-sm text-muted-foreground">A recruiter or an owner can ask for one.</p>}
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
      {canRun && (
        <div className="border-t border-border pt-5 space-y-3">
          {failed}
          <Button variant="outline" onClick={() => write.mutate()}><RotateCcw className="w-4 h-4" /> Write it again</Button>
        </div>
      )}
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

// ---- Profile ----

/** What they filled in at sign-up. */
const Facts = ({ of: f }: { of: CandidateProfileFacts }) => {
  const known = ([
    ["Location", f.location], ["Experience", formatExperience(f.years_experience)], ["Education", f.highest_education && (EDUCATION_LABEL[f.highest_education] ?? f.highest_education)],
    ["Can start", f.availability && (AVAILABILITY_LABEL[f.availability] ?? f.availability)], ["Hopes to earn", formatNaira(f.expected_salary)],
  ] as const).filter(([, v]) => v);
  return !known.length ? null : (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-4 border-b border-border pb-6">{known.map(([k, v]) => <div key={k}><dt className="text-sm text-muted-foreground">{k}</dt><dd className="font-semibold break-words">{v}</dd></div>)}</dl>
  );
};

const Profile = ({ id, facts }: { id: string; facts: CandidateProfileFacts }) => {
  const { data: p, isLoading } = useCandidateProfile(id);
  if (!isOn("candidateRecord")) {
    // Until the profile endpoint exists, the record shows what they filled in at sign-up.
    return <div className="space-y-6"><Facts of={facts} />{!safeLinkedIn(facts.linkedin_url) ? null : <a href={safeLinkedIn(facts.linkedin_url)!} target="_blank" rel="noopener noreferrer" className="font-semibold text-primary hover:underline underline-offset-4">LinkedIn</a>}{![facts.location, facts.years_experience, facts.highest_education, facts.availability, facts.expected_salary, facts.linkedin_url].some((v) => v != null && v !== "") && <p className="text-foreground-secondary">No profile details on record.</p>}</div>;
  }
  if (isLoading) return <LoadingBlock className="h-72 rounded-card" label="Loading the profile" />;
  // The sign-up facts always show, from the row it was opened from or the profile, whichever has each.
  const known = mergeFacts(facts, p);
  const linkedin = p?.linkedin || safeLinkedIn(known.linkedin_url);
  const links = [linkedin ? { label: "LinkedIn", url: linkedin } : null, ...(p?.links ?? [])]
    .flatMap((l) => { const href = safeUrl(l?.url); return l && href ? [{ label: l.label || href, href }] : []; });
  const linkList = !!links.length && <ul className="flex flex-wrap gap-x-5 gap-y-2">{links.map((l) => <li key={l.href}><a href={l.href} target="_blank" rel="noopener noreferrer" className="font-semibold text-primary hover:underline underline-offset-4">{l.label}</a></li>)}</ul>;
  if (!p || !(p.headline || p.about || p.experience.length || p.education.length)) {
    // "No profile yet" is about the professional profile only; what they gave at sign-up is above it.
    return <div className="space-y-6"><Facts of={known} />{linkList}<div className="space-y-2"><H>No profile yet.</H><p className="text-foreground-secondary">The candidate has not written about their work yet.</p></div></div>;
  }
  return (
    <div className="space-y-8">
      <Facts of={known} />
      <div className="space-y-3">
        {p.headline && <H>{p.headline}</H>}
        {p.about && <p className="text-foreground-secondary leading-relaxed whitespace-pre-line">{p.about}</p>}
        {linkList}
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
