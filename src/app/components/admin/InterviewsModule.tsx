import { useEffect, useState } from "react";
import { useAdminPermissions } from "../../lib/adminLevel";
import { useSearchParams } from "react-router-dom";
import { useInterviews } from "../../hooks/useHiring";
import { addressNow, useFilters } from "../../hooks/useFilters";
import type { Interview, Reply } from "../../interface/hiring.interface";
import { choicesFrom, daysWords } from "../../lib/filters";
import { REPLY, dayOf, stageOf, timeOf } from "../../lib/hiring";
import { INTERVIEW_ANSWERS, NO_INTERVIEW_FILTERS, RESULT, isInterviewWanted, type InterviewFilters, type Result } from "../../lib/listFilters";
import { readableDay, toDay } from "../../lib/dateRange";
import { nearDay } from "../../lib/format";
import { EmptyState } from "../brand/EmptyState";
import { FilterMany, FilterSpan, SavedFilters } from "../brand/FilterFields";
import { FilterChips, FilterPanel, type AppliedFilter } from "../brand/FilterPanel";
import { Plus, Search } from "../brand/icons";
import { LoadingTable } from "../brand/Loader";
import { PageHead } from "../brand/PageHead";
import { Tabs } from "../brand/Tabs";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { HiringFlow, type HiringStep } from "./HiringFlow";
import { InterviewStanding, ReachButtons } from "./InterviewRecord";

type Stage = ReturnType<typeof stageOf>;
const NONE: Record<Stage, [title: string, words: string]> = {
  coming: ["No interviews coming up.", "Invite a candidate who passed, and the interview is listed here by day."],
  waiting: ["Every outcome is recorded.", "An interview moves here once its time has passed."],
  past: ["No past interviews yet.", "An interview moves here once its outcome is recorded."],
};

const HELD = { link: "Online", address: "In person" };
const NEEDS = { link: "No link yet", phone: "No phone number", email: "Not emailed yet" };
const ROUND = { first: "First interview", later: "Second or later" };

const InterviewsModule = () => {
  const { canManageHiring } = useAdminPermissions();
  const [typed, setTyped] = useState("");
  const [search, setSearch] = useState("");
  useEffect(() => { const t = setTimeout(() => setSearch(typed.trim()), 400); return () => clearTimeout(t); }, [typed]);
  const [params, setParams] = useSearchParams();
  const asked = params.get("stage");
  const stage: Stage = asked === "waiting" || asked === "past" ? asked : "coming";
  const setStage = (s: Stage) => {
    const next = addressNow();
    if (s === "coming") next.delete("stage"); else next.set("stage", s);
    setParams(next, { replace: true });
  };
  const { f, set, clear, query, use } = useFilters(NO_INTERVIEW_FILTERS, INTERVIEW_ANSWERS);
  const [flow, setFlow] = useState<HiringStep | null>(null);
  const { data, isLoading, isError, refetch } = useInterviews(search);

  const all = data ?? [];
  const inStage = (s: Stage) => all.filter((i) => stageOf(i) === s);
  const of = (s: Stage) => inStage(s).filter((i) => isInterviewWanted(i, f));
  const shown = of(stage).sort((a, b) => (stage === "coming" ? 1 : -1) * a.starts_at.localeCompare(b.starts_at));
  const days: Interview[][] = [];
  for (const i of shown) {
    const last = days.at(-1);
    if (last && toDay(new Date(last[0].starts_at)) === toDay(new Date(i.starts_at))) last.push(i); else days.push([i]);
  }
  const dates = daysWords(f.from, f.to, readableDay);
  const one = <K extends "job" | "employer" | "interviewer" | "reply" | "result">(key: K, words: (v: string) => string = (v) => v): AppliedFilter[] =>
    f[key].map((v) => ({ label: words(v), clear: () => set({ [key]: f[key].filter((x) => x !== v) }) }));
  const applied: AppliedFilter[] = [
    ...one("job"), ...one("employer"), ...one("interviewer", (v) => `With ${v}`),
    ...(dates ? [{ label: `Held ${dates}`, clear: () => set({ from: "", to: "" }) }] : []),
    ...(f.held ? [{ label: HELD[f.held], clear: () => set({ held: "" }) }] : []),
    ...(f.round ? [{ label: ROUND[f.round], clear: () => set({ round: "" }) }] : []),
    ...(stage === "past" ? one("result", (v) => RESULT[v as Result]) : one("reply", (v) => REPLY[v as Reply].label)),
    ...(stage === "coming" && f.needs ? [{ label: NEEDS[f.needs], clear: () => set({ needs: "" }) }] : []),
  ];
  const narrowed = !!search || !!applied.length;
  const reset = () => { setTyped(""); setSearch(""); clear(); };
  const tab = (value: Stage, label: string) => ({ value, label: data ? `${label} (${of(value).length})` : label });

  return (
    <div className="space-y-6">
      <PageHead icon="calendar" label="Hiring" title="Interviews." action={canManageHiring && <Button onClick={() => setFlow({ step: "invite" })}><Plus className="w-4 h-4" /> Invite to interview</Button>}>
        Who is invited, whether they are coming, and what came of it.
      </PageHead>
      <div className="wv-toolbar">
        <Tabs label="Interviews" value={stage} onChange={setStage} tabs={[tab("coming", "Coming up"), tab("waiting", "To record"), tab("past", "Past")]} />
      </div>
      <FilterPanel list="interviews" applied={applied} onClear={clear} found={data && `${shown.length} of ${inStage(stage).length} ${inStage(stage).length === 1 ? "interview" : "interviews"}`}
        start={(
          <div className="relative w-full">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
            <Input className="pl-9" aria-label="Search interviews" placeholder="Name, job or employer" value={typed} onChange={(e) => setTyped(e.target.value)} />
          </div>
        )}
        foot={<SavedFilters list="interviews" query={query} filtered={!!applied.length} onUse={use} />}>
        <FilterMany label="Job" any="Any job" value={f.job} onChange={(job) => set({ job })} options={choicesFrom(all.map((i) => i.job?.job_title))} />
        <FilterMany label="Employer" any="Any employer" value={f.employer} onChange={(employer) => set({ employer })} options={choicesFrom(all.map((i) => i.job?.employer_name))} />
        <FilterMany label="Interviewer" any="Anyone" value={f.interviewer} onChange={(interviewer) => set({ interviewer })} options={choicesFrom(all.map((i) => i.interviewer))} />
        {stage === "past"
          ? <FilterMany label="Outcome" any="Any outcome" value={f.result} onChange={(result) => set({ result })} options={Object.entries(RESULT).map(([value, label]) => ({ value, label }))} />
          : <FilterMany label="Their reply" any="Any reply" value={f.reply} onChange={(reply) => set({ reply })} options={Object.entries(REPLY).map(([value, { label }]) => ({ value, label }))} />}
        <FilterSpan label="Day of the interview" days from={f.from} to={f.to} onChange={set} />
        <FilterChips<InterviewFilters["held"]> label="How it is held" value={f.held} onChange={(held) => set({ held })} options={[{ value: "", label: "Any" }, { value: "link", label: HELD.link }, { value: "address", label: HELD.address }]} />
        <FilterChips<InterviewFilters["round"]> label="Which interview" value={f.round} onChange={(round) => set({ round })} options={[{ value: "", label: "Any" }, { value: "first", label: ROUND.first }, { value: "later", label: ROUND.later }]} />
        {stage === "coming" && <FilterChips<InterviewFilters["needs"]> label="Still to do" value={f.needs} onChange={(needs) => set({ needs })} options={[{ value: "", label: "Any" }, { value: "link", label: NEEDS.link }, { value: "phone", label: NEEDS.phone }, { value: "email", label: NEEDS.email }]} />}
      </FilterPanel>

      {isLoading ? <LoadingTable rows={4} label="Loading interviews" />
        : isError ? <EmptyState title="The interviews did not load." action={<Button variant="outline" onClick={() => refetch()}>Try again</Button>}>Check your connection.</EmptyState>
        : !shown.length ? <EmptyState figure={narrowed ? "searching" : stage === "waiting" ? "certified" : "jobs"} title={narrowed ? "No interviews match." : NONE[stage][0]} action={narrowed && <Button variant="outline" onClick={reset}>Clear filters</Button>}>{narrowed ? "Try another name, or fewer filters." : NONE[stage][1]}</EmptyState>
        : days.map((list) => {
          const near = nearDay(list[0].starts_at);
          return (
            <section key={list[0].starts_at} className="space-y-3" aria-label={dayOf(list[0].starts_at)}>
              <h2 className="flex flex-wrap items-baseline gap-x-3"><span className="font-display font-extrabold text-h4 tracking-display">{near ?? dayOf(list[0].starts_at)}</span>{near && <span className="text-muted-foreground">{dayOf(list[0].starts_at)}</span>}</h2>
              <ul className="rounded-card bg-card shadow-resting divide-y divide-border">{list.map((i) => <Row key={i._id} interview={i} onOpen={() => setFlow({ step: "record", id: i._id })} />)}</ul>
            </section>
          );
        })}
      {flow && <HiringFlow start={flow} onClose={() => setFlow(null)} />}
    </div>
  );
};
export default InterviewsModule;

const Row = ({ interview: i, onOpen }: { interview: Interview; onOpen: () => void }) => {
  const stage = stageOf(i);
  return (
    <li className="flex flex-col gap-4 p-5 lg:flex-row lg:items-center">
      <p className="font-display font-extrabold text-h4 tracking-display tabular-nums lg:w-20 shrink-0">{timeOf(i.starts_at)}</p>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h3 className="font-semibold">{i.candidate.full_name}</h3>
          <InterviewStanding interview={i} />
          {stage === "coming" && i.held === "link" && !i.place && <Badge variant="warning">No link yet</Badge>}
        </div>
        <p className="text-sm text-muted-foreground mt-1 break-words">{[i.job ? [i.job.job_title, i.job.employer_name].filter(Boolean).join(" at ") : "No job in particular", i.round > 1 && `interview ${i.round}`, `with ${i.interviewer}`, i.held === "address" && "in person"].filter(Boolean).join(", ")}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {stage === "coming" && i.reply !== "coming" && <ReachButtons interview={i} size="sm" />}
        <Button variant="outline" size="sm" onClick={onOpen} aria-label={`Open the interview with ${i.candidate.full_name}`}>Open</Button>
      </div>
    </li>
  );
};
