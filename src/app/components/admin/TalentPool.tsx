import { Tabs } from "../brand/Tabs";
import { Tip } from "../brand/Tip";
import { useEffect, useState } from "react";
import { Award, Download, FileText, FlatIcon, Mail, Search, Star, departmentIcon } from "../brand/icons";
import { DataTable } from "../brand/DataTable";
import { EmptyState } from "../brand/EmptyState";
import { FilterChips, FilterPanel } from "../brand/FilterPanel";
import { LoadingCards, LoadingTable } from "../brand/Loader";
import { ViewToggle, useViewMode } from "../brand/ViewToggle";
import { Input } from "../ui/input";
import { Button } from "../ui/button";
import { Badge } from "../ui/badge";
import { Dropdown } from "../brand/Dropdown";
import { StatCard } from "../AdminDashboard";
import { toast } from "react-toastify";
import { axiosDelete, axiosPost } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import { useDepartments, useSkills } from "../../hooks/useSettings";
import { useJobs } from "../../hooks/useJobs";
import { useTalentPool, useTalentStats } from "../../hooks/useTalentPool";
import type { Talent, TalentPoolParams } from "../../hooks/useTalentPool";
import type { Department } from "../../interface/settings.interface";
import type { IJob } from "../../interface/job.interface";
import { CandidateRecord, type RecordPane } from "./CandidateRecord";
import { useAdminPermissions } from "../../lib/adminLevel";
import { InviteForm } from "./hiring/InviteForm";
import { formatDate } from "../../lib/format";
import { downloadCsv } from "../../lib/export";
import { formatPercent, roundPercent } from "../../lib/percent";

const deptId = (d?: string | Department) => (typeof d === "string" ? d : d?._id);
const deptName = (d?: string | Department) => (typeof d === "string" ? d : d?.department_name);

type View = "pool" | "leaderboard" | "match";

const TalentPool = () => {
  const { user } = useAuth();
  const enabled = !!user && user.role === "admin";

  const [view, setView] = useState<View>("pool");
  const [mode, setMode] = useViewMode("talent");
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [department, setDepartment] = useState("");
  const [skill, setSkill] = useState("");
  const [minScore, setMinScore] = useState(0);
  const [sort, setSort] = useState<NonNullable<TalentPoolParams["sort"]>>("avg_score");
  const [shortlistedOnly, setShortlistedOnly] = useState(false);
  const [jobId, setJobId] = useState("");
  const [inviting, setInviting] = useState<Talent | null>(null);
  const [detail, setDetail] = useState<{ of: Talent; start: RecordPane } | null>(null);

  useEffect(() => {
    const h = setTimeout(() => setDebounced(search.trim()), 400);
    return () => clearTimeout(h);
  }, [search]);

  const { data: departments } = useDepartments();
  const { data: skills } = useSkills();
  const { data: jobs } = useJobs(enabled, { page: 1, limit: 100 });
  const { data: stats } = useTalentStats(enabled);

  const selectedJob = jobs?.data?.find((j) => j._id === jobId) as IJob | undefined;
  const matchDept = selectedJob ? deptId(selectedJob.department) : undefined;

  const params: TalentPoolParams =
    view === "leaderboard"
      ? { sort: "avg_score", limit: 50 }
      : view === "match"
        ? { department: matchDept, sort: "avg_score", limit: 50 }
        : { search: debounced, department, skill, min_score: minScore || undefined, sort, shortlisted: shortlistedOnly, limit: 24 };

  const poolEnabled = enabled && (view !== "match" || !!matchDept);
  const { data: pool, isLoading: poolLoading, refetch } = useTalentPool(poolEnabled, params);
  const talents = (poolEnabled && pool?.data) || [];

  const hasFilters = !!(search || department || skill || minScore || shortlistedOnly);
  const clearFilters = () => { setSearch(""); setDepartment(""); setSkill(""); setMinScore(0); setShortlistedOnly(false); };
  const open = (t: Talent, start: RecordPane = "analysis") => setDetail({ of: t, start });

  const toggleShortlist = async (t: Talent) => {
    try {
      if (t.shortlisted) await axiosDelete(`talent-pool/${t._id}/shortlist`, true);
      else await axiosPost(`talent-pool/${t._id}/shortlist`, {}, true);
      refetch();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "The shortlist was not changed. Try again.");
    }
  };

  const invite = (t: Talent) => setInviting(t);

  const exportPool = () =>
    downloadCsv(
 "talent-pool",
      talents.map((t) => ({
        name: t.full_name, email: t.email, phone: t.phone ?? "",
        certified_in: t.certified_departments.map((d) => d.department_name).join("; "),
        avg_score: roundPercent(t.avg_score), pass_rate: roundPercent(t.pass_rate), assessments: t.assessments_taken,
        last_active: formatDate(t.last_active),
      }))
    );

  // The pool and the job match show the same people, as cards or as a table.
  const list = mode === "table" ? (
    <DataTable
      label="Talent pool"
      rows={talents}
      rowKey={(t) => t._id}
      columns={[
        { key: "who", head: "Candidate", cell: (t) => <Person t={t} /> },
        { key: "certified", head: "Certified in", cell: (t) => (
          <ul className="space-y-1">{t.certified_departments.map((d) => <li key={d.department_name}>{d.department_name}, {formatPercent(d.score)}</li>)}</ul>
        ) },
        { key: "score", head: "Average score", num: true, cell: (t) => <span className="font-semibold">{formatPercent(t.avg_score)}</span> },
        { key: "pass", head: "Pass rate", num: true, cell: (t) => formatPercent(t.pass_rate) },
        { key: "active", head: "Last test", cell: (t) => <span className="text-muted-foreground whitespace-nowrap">{formatDate(t.last_active)}</span> },
        { key: "actions", head: "Actions", actions: true, cell: (t) => (
          <>
            <ShortlistButton t={t} onClick={() => toggleShortlist(t)} />
            <InviteButton t={t} small onClick={() => invite(t)} />
            <Button size="sm" variant="outline" onClick={() => open(t)}>View record</Button>
          </>
        ) },
      ]}
      foot={<span>{talents.length} of {pool?.meta?.total ?? talents.length} candidates</span>}
      minWidth={860}
    />
  ) : (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
      {talents.map((t) => (
        <TalentCard key={t._id} talent={t} matchDept={view === "match" ? matchDept : undefined} onView={() => open(t)} onCv={() => open(t, "cv")} onStar={() => toggleShortlist(t)} onInvite={() => invite(t)} />
      ))}
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 md:gap-6">
        <StatCard title="In the pool" value={stats?.total ?? 0} description="Passed at least one test" plate />
        <StatCard title="Certificates" value={stats?.certified ?? 0} description="Earned by the pool" />
        <StatCard title="Average score" value={formatPercent(stats?.avg_score ?? 0)} description="Across the pool" />
        <StatCard title="Top department" value={stats?.top_department ?? "—"} description="Most certified" />
      </div>

      {/* View tabs */}
      <Tabs label="Talent pool" value={view} onChange={setView} tabs={[
        { value: "pool", label: "Pool", icon: "team" },
        { value: "leaderboard", label: "Leaderboard", icon: "results" },
        { value: "match", label: "Match to a job", icon: "jobs" },
      ]} />

      {view === "pool" && (
        <>
          <FilterPanel
            list="talent"
            start={(
              <div className="relative w-full">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
                <Input className="pl-9" aria-label="Search the pool" placeholder="Name or email" value={search} onChange={(e) => setSearch(e.target.value)} />
              </div>
            )}
            end={(
              <>
                <ViewToggle view={mode} onChange={setMode} />
                <Button variant="outline" size="sm" onClick={exportPool} disabled={!talents.length}><Download className="w-4 h-4" /> Export CSV</Button>
              </>
            )}
            applied={[
              department && departments?.find((d) => d._id === department)?.department_name,
              skill, minScore && `${minScore}% and up`, shortlistedOnly && "Shortlisted",
            ].filter((x): x is string => typeof x === "string" && !!x)}
            onClear={clearFilters}
          >
            <label className="wv-filters__field"><span>Department</span>
              <Dropdown value={department} onChange={setDepartment}
                options={[{ value: "", label: "All departments" }, ...(departments ?? []).map((d) => ({ value: d._id, label: d.department_name }))]} />
            </label>
            <label className="wv-filters__field"><span>Trait</span>
              <Dropdown value={skill} onChange={setSkill}
                options={[{ value: "", label: "All traits" }, ...(skills ?? []).map((k) => ({ value: k.skill_name, label: k.skill_name }))]} />
            </label>
            <label className="wv-filters__field"><span>Order</span>
              <Dropdown value={sort} onChange={setSort}
                options={[{ value: "avg_score", label: "Highest score" }, { value: "pass_rate", label: "Pass rate" }, { value: "recent", label: "Most recent" }]} />
            </label>
            <FilterChips label="Lowest score" value={String(minScore)} onChange={(v) => setMinScore(Number(v))}
              options={[{ value: "0", label: "Any score" }, { value: "50", label: "50% and up" }, { value: "70", label: "70% and up" }, { value: "80", label: "80% and up" }]} />
            <FilterChips label="Show" value={shortlistedOnly ? "short" : "all"} onChange={(v) => setShortlistedOnly(v === "short")}
              options={[{ value: "all", label: "Everyone" }, { value: "short", label: "Shortlisted" }]} />
          </FilterPanel>

          {poolLoading ? <Loading table={mode === "table"} /> : !talents.length ? (
            <EmptyState figure={hasFilters ? "searching" : "certified"} title={hasFilters ? "Nobody matches." : "The pool is empty."}
              action={hasFilters && <Button variant="outline" onClick={clearFilters}>Clear filters</Button>}>
              {hasFilters ? "Try a lower score or another department." : "Candidates join the pool when they pass a test."}
            </EmptyState>
          ) : list}
        </>
      )}

      {view === "leaderboard" && (
        poolLoading ? <Loading table={mode === "table"} /> : !talents.length ? (
          <EmptyState figure="certified" title="No results yet.">Candidates are ranked here once they pass a test.</EmptyState>
        ) : (
          <DataTable
            label="Leaderboard"
            rows={talents.map((t, i) => ({ ...t, rank: i + 1 }))}
            rowKey={(t) => t._id}
            columns={[
              { key: "rank", head: "Rank", cell: (t) => <span className="font-display font-extrabold text-h4 tabular-nums">{t.rank}</span> },
              { key: "who", head: "Candidate", cell: (t) => <Person t={t} /> },
              { key: "certified", head: "Certified in", cell: (t) => t.certified_departments.map((d) => d.department_name).join(", ") || "—" },
              { key: "pass", head: "Pass rate", num: true, cell: (t) => formatPercent(t.pass_rate) },
              { key: "score", head: "Average score", num: true, cell: (t) => <span className="font-semibold">{formatPercent(t.avg_score)}</span> },
              { key: "actions", head: "Actions", actions: true, cell: (t) => <Button size="sm" variant="outline" onClick={() => open(t)}>View record</Button> },
            ]}
            foot={<span>The top {talents.length}, by average score</span>}
          />
        )
      )}

      {view === "match" && (
        <div className="space-y-6">
          <div className="wv-toolbar">
            <label className="flex flex-col gap-2 w-full sm:w-96">
              <span className="font-semibold text-foreground">Job to fill</span>
              <Dropdown value={jobId} onChange={setJobId} placeholder="Choose a job" search
                options={(jobs?.data ?? []).map((j) => ({ value: j._id ?? "", label: j.job_title, hint: deptName(j.department) }))} />
            </label>
            {!!talents.length && <div className="wv-toolbar__end flex-wrap"><ViewToggle view={mode} onChange={setMode} /></div>}
          </div>
          {!jobId ? (
            <EmptyState figure="jobs" title="Choose a job.">Everyone certified for its department is listed here, highest score first.</EmptyState>
          ) : poolLoading ? <Loading table={mode === "table"} /> : !talents.length ? (
            <EmptyState figure="searching" title="Nobody is certified for this job yet.">They appear here as soon as they pass its department's test.</EmptyState>
          ) : (
            <>
              <p className="text-foreground-secondary">
                <span className="font-semibold text-foreground">{talents.length}</span> certified in {deptName(selectedJob?.department)}, highest score first.
              </p>
              {list}
            </>
          )}
        </div>
      )}

      {inviting && <InviteForm to={[inviting]} job={view === "match" && selectedJob ? { _id: selectedJob._id!, job_title: selectedJob.job_title, department_name: deptName(selectedJob.department) } : undefined} onClose={() => setInviting(null)} />}
      {detail && (
        <CandidateRecord
          of={{ ...detail.of, job: view === "match" && selectedJob?._id ? { _id: selectedJob._id, job_title: selectedJob.job_title } : undefined }}
          start={detail.start}
          onClose={() => setDetail(null)}
        />
      )}
    </div>
  );
};

export default TalentPool;

const initials = (name: string) => name.split(" ").map((n) => n[0]).join("").substring(0, 2).toUpperCase();

const Person = ({ t }: { t: Talent }) => (
  <div className="flex items-center gap-3 min-w-0">
    <span className="w-10 h-10 rounded-full bg-accent text-primary flex items-center justify-center font-semibold text-sm shrink-0">{initials(t.full_name)}</span>
    <div className="min-w-0">
      <p className="font-semibold text-foreground truncate">{t.full_name}</p>
      <p className="text-sm text-muted-foreground truncate">{t.email}</p>
    </div>
  </div>
);

const InviteButton = ({ t, small, onClick }: { t: Talent; small?: boolean; onClick: () => void }) => {
  const { canManageHiring } = useAdminPermissions();
  return canManageHiring && <Button variant="outline" size="icon" className={small ? "size-9" : ""} aria-label={`Invite ${t.full_name}`} title="Invite" onClick={onClick}><Mail className="w-4 h-4" /></Button>;
};

const ShortlistButton = ({ t, onClick }: { t: Talent; onClick: () => void }) => {
  const { canManageHiring } = useAdminPermissions();
  if (!canManageHiring) return null;
  return (
    <Tip text={t.shortlisted ? "Shortlisted" : "Shortlist"}>
      <button type="button" className="wv-toggle wv-toggle--small" aria-pressed={!!t.shortlisted} aria-label={`Shortlist ${t.full_name}`} onClick={onClick}>
        <Star className="w-4 h-4" filled={!!t.shortlisted} />
      </button>
    </Tip>
  );
};

const TalentCard = ({ talent: t, matchDept, onView, onCv, onStar, onInvite }: {
  talent: Talent; matchDept?: string; onView: () => void; onCv: () => void; onStar: () => void; onInvite: () => void;
}) => (
  <article className="rounded-card bg-card shadow-resting hover:shadow-raised transition-shadow p-6 flex flex-col">
    <div className="flex items-start justify-between gap-3">
      <Person t={t} />
      <ShortlistButton t={t} onClick={onStar} />
    </div>

    <dl className="grid grid-cols-3 gap-3 mt-5 border-y border-border py-4">
      {([["Average", formatPercent(t.avg_score)], ["Pass rate", formatPercent(t.pass_rate)], ["Tests", t.assessments_taken]] as const).map(([k, v]) => (
        <div key={k}>
          <dt className="text-sm text-muted-foreground">{k}</dt>
          <dd className="font-display font-extrabold text-h4 tracking-display tabular-nums mt-1">{v}</dd>
        </div>
      ))}
    </dl>

    <ul className="mt-4 space-y-3">
      {t.certified_departments.map((d) => (
        <li key={d.department_name} className="flex items-center gap-3">
          <FlatIcon name={departmentIcon(d.department_name)} className="w-10 h-10" />
          <span className="min-w-0 flex-1 text-foreground">
            {d.department_name}
            {matchDept && d.department_id === matchDept && <span className="block text-sm text-muted-foreground">Covers this job</span>}
          </span>
          <Badge variant="success" className="gap-1"><Award className="w-3 h-3" /> {formatPercent(d.score)}</Badge>
        </li>
      ))}
    </ul>

    {!!t.top_skills?.length && (
      <p className="text-sm text-muted-foreground mt-4">
        Strongest in {t.top_skills.slice(0, 3).map((k) => `${k.skill_name.toLowerCase()} ${formatPercent(k.percentage)}`).join(", ")}.
      </p>
    )}

    <div className="mt-auto flex gap-2 pt-5">
      <Button variant="outline" className="flex-1" onClick={onView}>View record</Button>
      {t.cv?.url && (
        <Button variant="outline" size="icon" aria-label={`Open ${t.full_name}'s CV`} title="Open CV" onClick={onCv}><FileText className="w-4 h-4" /></Button>
      )}
      <InviteButton t={t} onClick={onInvite} />
    </div>
  </article>
);

const Loading = ({ table }: { table?: boolean }) => (table ? <LoadingTable label="Loading the pool" /> : <LoadingCards label="Loading the pool" />);

