import { useEffect, useState } from "react";
import { MAX_INVITES, useRecommended, type InvitationType, type RecommendedSort } from "../../../hooks/useInvitations";
import type { JobRef } from "../../../interface/hiring.interface";
import { useAdminPermissions } from "../../../lib/adminLevel";
import { formatExperience } from "../../../lib/candidateProfile";
import { formatDate } from "../../../lib/format";
import { Dropdown } from "../../brand/Dropdown";
import { EmptyState } from "../../brand/EmptyState";
import { Search } from "../../brand/icons";
import { LoadingTable } from "../../brand/Loader";
import { Button } from "../../ui/button";
import { Checkbox } from "../../ui/checkbox";
import { Input } from "../../ui/input";
import { InviteForm, type Invitee } from "./InviteForm";
import { InviteBadge } from "./InviteList";
import { BestScore, type OpenRecord } from "./JobApplicants";
import { PageControls } from "./PageControls";
import { TraitScores } from "./TraitScores";

const SORTS: { value: RecommendedSort; label: string }[] = [
  { value: "score", label: "Best score" }, { value: "submitted", label: "Newest test" }, { value: "experience", label: "Experience" }, { value: "name", label: "Name" },
];

/** People who passed the job's test and have not applied. The way in for them is an invitation. */
export const Recommended = ({ job, isOpen, onOpen }: { job: JobRef; isOpen: boolean; onOpen: OpenRecord }) => {
  const [search, setSearch] = useState("");
  const [find, setFind] = useState("");
  const [sort, setSort] = useState<RecommendedSort>("score");
  const [page, setPage] = useState(1);
  const [picked, setPicked] = useState<Invitee[]>([]);
  const [inviting, setInviting] = useState<{ to: Invitee[]; type: InvitationType } | null>(null);
  const { canManageHiring } = useAdminPermissions();
  const canInvite = canManageHiring && isOpen;
  useEffect(() => {
    const wait = setTimeout(() => { setFind(search.trim()); setPage(1); }, 300);
    return () => clearTimeout(wait);
  }, [search]);
  const { data, isLoading, error, refetch } = useRecommended(job._id, { page, limit: 20, search: find || undefined, sort, order: sort === "name" ? "asc" : "desc" });
  if (isLoading) return <LoadingTable rows={3} label="Finding people who passed" />;
  if (error || !data) return <EmptyState title="The list did not load." action={<Button variant="outline" onClick={() => refetch()}>Try again</Button>}>{error?.message}</EmptyState>;

  const { summary, meta } = data;
  const below = summary.below_requirements ?? 0;
  const pick = (p: Invitee, on: boolean) => setPicked((now) => (on ? [...now, p] : now.filter((x) => x._id !== p._id)));
  return (
    <div className="space-y-4">
      <p className="text-foreground-secondary">
        {summary.eligible > 0 && `${summary.eligible} passed the ${meta.job.department.department_name} test and ${summary.eligible === 1 ? "has" : "have"} not applied.`}
        {meta.requirements?.min_score ? ` This job asks for ${meta.requirements.min_score}% or more.` : ""}
        {below > 0 && ` ${below} more passed, but below what this job asks for.`}
      </p>
      {meta.warning && <p role="status" className="rounded-control bg-accent px-4 py-3">{meta.warning}</p>}
      {!isOpen && <p role="status" className="rounded-control bg-accent px-4 py-3">This job is closed. Open it to invite people.</p>}
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
          <Input aria-label="Search people who passed" placeholder="Name, email or location" className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Dropdown className="sm:w-48!" label="Sort by" value={sort} onChange={(v) => { setSort(v); setPage(1); }} options={SORTS} />
      </div>
      {!!picked.length && (
        <div className="flex flex-wrap items-center gap-2 rounded-control bg-accent px-4 py-3">
          <p className="font-semibold mr-auto" role="status">{picked.length} chosen</p>
          <Button variant="ghost" onClick={() => setPicked([])}>Clear</Button>
          <Button onClick={() => setInviting({ to: picked, type: "apply" })}>Invite {picked.length}</Button>
        </div>
      )}
      {!data.data.length ? (
        <EmptyState figure={find ? "searching" : "empty"} title={find ? "Nobody matches." : "Nobody to recommend yet."}>{find ? "Try another name." : "Everyone who passed this test has applied or has an invitation waiting."}</EmptyState>
      ) : (
        <ol className="divide-y divide-border border-y border-border">
          {data.data.map(({ candidate: c, ...r }) => {
            const on = picked.some((p) => p._id === c._id);
            return (
              <li key={c._id} className="py-5 flex flex-col gap-4 lg:flex-row lg:items-start">
                <div className="flex min-w-0 flex-1 gap-2">
                  {canInvite && <label className="flex size-11 -ml-3 -mt-2.5 shrink-0 items-center justify-center cursor-pointer"><Checkbox checked={on} disabled={!on && picked.length >= MAX_INVITES} aria-label={`Choose ${c.full_name}`} onCheckedChange={(v) => pick({ _id: c._id, full_name: c.full_name }, v === true)} /></label>}
                  <div className="min-w-0 space-y-1">
                    <h4 className="font-semibold">{sort === "score" && r.rank ? `${r.rank}. ` : ""}{c.full_name}</h4>
                    <p className="text-sm text-muted-foreground break-words">{[c.email, c.location, formatExperience(c.years_experience)].filter(Boolean).join(", ")}</p>
                    <p className="text-sm text-muted-foreground">Passed {formatDate(r.best_submitted_at)}</p>
                    {r.last_invite && <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">Last invited {formatDate(r.last_invite.createdAt)} <InviteBadge status={r.last_invite.status} /></p>}
                    <TraitScores skills={r.skills} className="pt-1" />
                  </div>
                </div>
                <BestScore score={r.best_score} passed attempts={r.attempts} onOpen={() => onOpen({ ...c, job }, "tests", r.best_attempt_id)} />
                <div className="flex flex-wrap gap-2 lg:max-w-80 lg:justify-end">
                  {canInvite && <Button variant="outline" onClick={() => setInviting({ to: [c], type: "apply" })}>Invite</Button>}
                  <Button variant="outline" onClick={() => onOpen({ ...c, job }, "analysis")}>View record</Button>
                </div>
              </li>
            );
          })}
        </ol>
      )}
      <PageControls page={page} totalPages={meta.totalPages} total={meta.total} limit={meta.limit} noun="candidates" onPage={setPage} />
      {inviting && (
        <InviteForm to={inviting.to} type={inviting.type} job={{ _id: job._id, job_title: job.job_title, department_name: meta.job.department.department_name }} onClose={() => setInviting(null)}
          onSent={(sent) => setPicked((now) => now.filter((p) => !sent.results.some((x) => x.candidate_id === p._id && x.outcome !== "skipped")))} />
      )}
    </div>
  );
};
