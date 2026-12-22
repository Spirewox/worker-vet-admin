import { useEffect, useState } from "react";
import type { PipelineStatus } from "../../../hooks/useCandidates";
import { useJobApplicants, type ApplicantSort } from "../../../hooks/useJobs";
import type { JobRef } from "../../../interface/hiring.interface";
import type { IJob } from "../../../interface/job.interface";
import { useAdminPermissions } from "../../../lib/adminLevel";
import { formatDate } from "../../../lib/format";
import { STAGE, STAGES, percent } from "../../../lib/pipeline";
import { Dropdown } from "../../brand/Dropdown";
import { EmptyState } from "../../brand/EmptyState";
import { FilterChips } from "../../brand/FilterPanel";
import { FileText, Search } from "../../brand/icons";
import { LoadingTable } from "../../brand/Loader";
import { Tabs } from "../../brand/Tabs";
import { Badge } from "../../ui/badge";
import { Button } from "../../ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "../../ui/dialog";
import { Input } from "../../ui/input";
import { CandidateRecord, type RecordOf, type RecordPane } from "../CandidateRecord";
import { HiringFlow, type HiringStep } from "../HiringFlow";
import { useInterviews } from "../../../hooks/useHiring";
import { isOn } from "../../../lib/features";
import { stageOf } from "../../../lib/hiring";
import { InviteList } from "./InviteList";
import { PageControls } from "./PageControls";
import { Recommended } from "./Recommended";
import { StageFlow, StagePicker, type Move } from "./Stage";
import { TraitScores } from "./TraitScores";

type Part = "applicants" | "recommended" | "invited";
export type OpenRecord = (of: RecordOf, start: RecordPane, attempt?: string | null) => void;

/** The people of one job: who applied, who else passed its test, and who was invited. */
export const JobApplicants = ({ job, onClose }: { job: IJob; onClose: () => void }) => {
  const [part, setPart] = useState<Part>("applicants");
  const [record, setRecord] = useState<{ of: RecordOf; start: RecordPane; attempt?: string | null } | null>(null);
  const ref: JobRef = { _id: job._id!, job_title: job.job_title, employer_name: job.employer_name };
  const open: OpenRecord = (of, start, attempt) => setRecord({ of, start, attempt });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-5xl max-h-[92dvh] overflow-y-auto rounded-card bg-card gap-5 content-start">
        <div className="pr-8">
          <DialogTitle className="font-display font-extrabold text-h3 tracking-display">{job.job_title}.</DialogTitle>
          <DialogDescription className="mt-1">{[job.employer_name, job.is_active === false ? "Closed" : "Open"].filter(Boolean).join(", ")}</DialogDescription>
        </div>
        <Tabs label="People for this job" value={part} onChange={setPart} tabs={[
          { value: "applicants", label: "Applicants", icon: "team" }, { value: "recommended", label: "Recommended", icon: "star" }, { value: "invited", label: "Invited", icon: "communication" },
        ]} />
        {part === "applicants" ? <Applicants job={ref} onOpen={open} onRecommended={() => setPart("recommended")} />
          : part === "recommended" ? <Recommended job={ref} isOpen={job.is_active !== false} onOpen={open} />
          : <InviteList job={job._id!} />}
        {record && <CandidateRecord of={record.of} start={record.start} attempt={record.attempt} onClose={() => setRecord(null)} />}
      </DialogContent>
    </Dialog>
  );
};

const SORTS: { value: ApplicantSort; label: string }[] = [
  { value: "score", label: "Best score" }, { value: "applied", label: "Newest" }, { value: "name", label: "Name" }, { value: "status", label: "Stage" },
];

const Applicants = ({ job, onOpen, onRecommended }: { job: JobRef; onOpen: OpenRecord; onRecommended: () => void }) => {
  const [search, setSearch] = useState("");
  const [find, setFind] = useState("");
  const [status, setStatus] = useState<PipelineStatus | "">("");
  const [sort, setSort] = useState<ApplicantSort>("score");
  const [page, setPage] = useState(1);
  const [move, setMove] = useState<Move | null>(null);
  const [hiring, setHiring] = useState<HiringStep | null>(null);
  const { data: interviews } = useInterviews();
  const interviewOf = (who: string) => interviews?.find((i) => i.candidate._id === who && i.job?._id === job._id && stageOf(i) !== "past");
  const { canManageHiring } = useAdminPermissions();
  useEffect(() => {
    const wait = setTimeout(() => { setFind(search.trim()); setPage(1); }, 300);
    return () => clearTimeout(wait);
  }, [search]);
  const { data, isLoading, error, refetch } = useJobApplicants(true, job._id, { page, limit: 20, search: find || undefined, status: status || undefined, sort, order: sort === "score" || sort === "applied" ? "desc" : "asc" });

  if (isLoading) return <LoadingTable rows={3} label="Loading applicants" />;
  if (error) return <EmptyState title="The applicants did not load." action={<Button variant="outline" onClick={() => refetch()}>Try again</Button>}>{error.message}</EmptyState>;
  if (!data?.summary.total) return (
    <EmptyState figure="empty" title="Nobody has applied yet." action={<Button variant="outline" onClick={onRecommended}>See who passed the test</Button>}>Copy the job's link, make an ad, or invite people who passed.</EmptyState>
  );
  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
          <Input aria-label="Search applicants" placeholder="Name, email or phone" className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Dropdown className="sm:w-48!" label="Sort by" value={sort} onChange={(v) => { setSort(v); setPage(1); }} options={SORTS} />
      </div>
      <div><FilterChips label="Stage" value={status} onChange={(s) => { setStatus(s); setPage(1); }}
        options={[{ value: "", label: `All (${data.summary.total})` }, ...STAGES.map((s) => ({ value: s, label: `${STAGE[s]} (${data.summary.by_status[s] ?? 0})` }))]} /></div>
      {!data.data.length ? <p className="py-6 text-foreground-secondary">No applicants match.</p> : (
        <ol className="divide-y divide-border border-y border-border">
          {data.data.map((a) => {
            const who = a.applicant;
            const of: RecordOf = { ...who, job };
            const set = interviewOf(who._id);
            return (
              <li key={a._id} className="py-5 flex flex-col gap-4 lg:flex-row lg:items-start">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <h4 className="font-semibold">{sort === "score" && a.rank ? `${a.rank}. ` : ""}{who.full_name}</h4>
                    {a.source === "invited" && <Badge variant="outline">Invited</Badge>}
                    {a.meets_requirements != null && <Badge variant={a.meets_requirements ? "success" : "warning"}>{a.meets_requirements ? "Meets the requirements" : "Below the requirements"}</Badge>}
                  </div>
                  <p className="text-sm text-muted-foreground break-words">{[who.email, who.phone].filter(Boolean).join(", ")}</p>
                  <p className="text-sm text-muted-foreground">Applied {formatDate(a.createdAt)}</p>
                  {!!a.requirement_gaps?.length && <p className="text-sm text-foreground-secondary">{a.requirement_gaps.join(", ")}</p>}
                  <TraitScores skills={a.skills} className="pt-1" />
                </div>
                <BestScore score={a.best_score} passed={a.best_result === "pass"} attempts={a.attempts} onOpen={() => onOpen(of, "tests", a.best_attempt_id)} />
                <div className="flex flex-wrap items-center gap-2 lg:max-w-80 lg:justify-end">
                  <StagePicker status={a.status ?? "applied"} name={who.full_name} onMove={(to) => setMove({ application: a._id, to, candidate: who, job })} />
                  {set ? <Button variant="outline" onClick={() => setHiring({ step: "record", id: set._id })}>Open the interview</Button>
                    : canManageHiring && isOn("interviews") && a.status === "interview" && <Button variant="outline" onClick={() => setHiring({ step: "invite", candidate: who, job })}>Set the interview</Button>}
                  {who.cv?.filename && <Button variant="outline" onClick={() => onOpen(of, "cv")}><FileText className="w-4 h-4" /> Open CV</Button>}
                  <Button variant="outline" onClick={() => onOpen(of, "analysis")}>View record</Button>
                </div>
              </li>
            );
          })}
        </ol>
      )}
      <PageControls page={page} totalPages={data.meta.totalPages} total={data.meta.total} limit={data.meta.limit} noun="applicants" onPage={setPage} />
      {move && <StageFlow move={move} onClose={() => setMove(null)} />}
      {hiring && <HiringFlow start={hiring} onClose={() => setHiring(null)} />}
    </div>
  );
};

/** The best score, which opens the test behind it. */
export const BestScore = ({ score, passed, attempts, onOpen }: { score: number | null; passed: boolean; attempts: number; onOpen: () => void }) =>
  score == null ? <p className="text-sm text-muted-foreground lg:w-32">Not tested</p> : (
    <div className="lg:w-32 space-y-1">
      <p className="font-display font-extrabold text-h4 tracking-display tabular-nums">{percent(score)}</p>
      <Badge variant={passed ? "success" : "destructive"}>{passed ? "Passed" : "Not passed"}</Badge>
      <button type="button" onClick={onOpen} className="block min-h-11 text-sm font-semibold text-primary hover:underline underline-offset-4">{attempts} test{attempts === 1 ? "" : "s"}, see answers</button>
    </div>
  );
