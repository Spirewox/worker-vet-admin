import { useEffect, useState } from "react"
import { ArrowDown, ArrowUp, FileText, Mail, Search, Sparkles, Users, X } from "lucide-react"
import { Button } from "../../ui/button"
import { Input } from "../../ui/input"
import { Skeleton } from "../../ui/skeleton"
import { useJobApplicants } from "../../../hooks/useJobs"
import type { ApplicantSort, JobApplicant } from "../../../hooks/useJobs"
import type { PipelineStatus } from "../../../hooks/useCandidates"
import type { IJob } from "../../../interface/job.interface"
import { CandidateDrawer } from "./CandidateDrawer"
import type { DrawerCandidate } from "./CandidateDrawer"
import { PageControls } from "./PageControls"
import { StatusBadge, StatusControl } from "./StatusControl"
import { SkillBars } from "./SkillBars"
import { formatDate, formatPercent, PIPELINE_STATUSES, scoreClass, STATUS_LABEL } from "./pipeline"
import { RecommendedList } from "./RecommendedList"
import { InviteStatusList } from "./InviteStatusList"
import { useInvitations, useRecommended } from "../../../hooks/useInvitations"

type PanelTab = "applicants" | "recommended" | "invited"

const SORTS: { value: ApplicantSort; label: string }[] = [
  { value: "score", label: "Score" },
  { value: "applied", label: "Applied date" },
  { value: "name", label: "Name" },
  { value: "status", label: "Pipeline stage" },
]

/** A job's applicants ranked by best score in the job's department, with pipeline controls. */
export function JobApplicantsPanel({ job, onClose }: { job: IJob; onClose: () => void }) {
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(20)
  const [status, setStatus] = useState<PipelineStatus | "">("")
  const [sort, setSort] = useState<ApplicantSort>("score")
  const [order, setOrder] = useState<"asc" | "desc">("desc")
  const [search, setSearch] = useState("")
  const [debounced, setDebounced] = useState("")
  const [drawer, setDrawer] = useState<{ candidate: DrawerCandidate; attemptId: string | null } | null>(null)
  const [tab, setTab] = useState<PanelTab>("applicants")
  // Tab counts (spec 6): who passed but hasn't applied, and invites sent for this job.
  const { data: recommendedCount } = useRecommended(job._id, { page: 1, limit: 1 })
  const { data: invitedCount } = useInvitations({ job: job._id, page: 1, limit: 1 })

  useEffect(() => {
    const t = setTimeout(() => { setDebounced(search); setPage(1) }, 300)
    return () => clearTimeout(t)
  }, [search])

  const { data, isLoading, isFetching, error } = useJobApplicants(!!job._id, job._id, {
    page,
    limit,
    status: status || undefined,
    sort,
    order,
    search: debounced || undefined,
  })
  const summary = data?.summary
  const departmentName = data?.meta.job.department?.department_name

  const changeSort = (value: ApplicantSort) => {
    setSort(value)
    setOrder(value === "name" || value === "status" ? "asc" : "desc")
    setPage(1)
  }

  const openDrawer = (row: JobApplicant, attemptId: string | null = null) =>
    setDrawer({
      candidate: {
        _id: row.applicant._id,
        full_name: row.applicant.full_name,
        email: row.applicant.email,
        phone: row.applicant.phone,
        cv: row.applicant.cv ?? null,
        target_department: row.applicant.target_department,
      },
      attemptId,
    })

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4 animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-xl shadow-2xl w-full max-w-6xl max-h-[92vh] overflow-hidden flex flex-col animate-in zoom-in-95 duration-200"
        onClick={e => e.stopPropagation()}
      >
        <div className="p-4 sm:p-5 border-b border-slate-100 flex justify-between items-start gap-2 bg-slate-50/50">
          <div className="min-w-0">
            <h3 className="text-lg font-bold text-slate-900">Applicants · {job.job_title}</h3>
            <p className="text-sm text-slate-500 mt-0.5">
              Ranked by best submitted {departmentName ? <strong>{departmentName}</strong> : "department"} assessment score
              {summary && summary.scored > 0 && (
                <> · average <strong className="text-slate-700">{formatPercent(summary.average_score)}</strong></>
              )}
            </p>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close">
            <X className="w-5 h-5 text-slate-400 hover:text-slate-900" />
          </Button>
        </div>

        <div className="px-4 sm:px-5 pt-3 shrink-0 flex gap-1 border-b border-slate-100" role="tablist" aria-label="Applicants, recommended and invited">
          <PanelTabButton active={tab === "applicants"} onClick={() => setTab("applicants")} icon={<Users className="w-4 h-4" />} label="Applicants" count={summary?.total} />
          <PanelTabButton active={tab === "recommended"} onClick={() => setTab("recommended")} icon={<Sparkles className="w-4 h-4" />} label="Recommended" count={recommendedCount?.summary.eligible} />
          <PanelTabButton active={tab === "invited"} onClick={() => setTab("invited")} icon={<Mail className="w-4 h-4" />} label="Invited" count={invitedCount?.summary.total} />
        </div>

        {tab === "recommended" ? (
          <RecommendedList job={job as { _id: string; job_title: string; is_active?: boolean }} onOpenCandidate={(candidate, attemptId) => setDrawer({ candidate, attemptId })} />
        ) : tab === "invited" ? (
          <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-5 py-4">
            <InviteStatusList jobId={job._id} />
          </div>
        ) : (<>
        {/* Status filter: wrapping pills with counts (no sideways scrolling). */}
        <div className="px-4 sm:px-5 pt-4 shrink-0 flex flex-wrap gap-1.5" role="group" aria-label="Filter by pipeline status">
          <StatusPill label="All" count={summary?.total} active={status === ""} onClick={() => { setStatus(""); setPage(1) }} />
          {PIPELINE_STATUSES.map(s => (
            <StatusPill
              key={s}
              label={STATUS_LABEL[s]}
              count={summary?.by_status[s]}
              active={status === s}
              onClick={() => { setStatus(status === s ? "" : s); setPage(1) }}
            />
          ))}
        </div>

        <div className="px-4 sm:px-5 py-3 flex flex-col sm:flex-row gap-2 sm:items-center">
          <div className="relative flex-1 min-w-0">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <Input className="pl-9 h-9" placeholder="Search applicants…" value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-600">
            Sort by
            <select className="h-9 rounded-md border border-slate-200 bg-white px-2 text-sm" value={sort} onChange={e => changeSort(e.target.value as ApplicantSort)}>
              {SORTS.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
            <Button variant="outline" size="sm" onClick={() => { setOrder(o => (o === "asc" ? "desc" : "asc")); setPage(1) }} aria-label="Toggle sort order">
              {order === "asc" ? <ArrowUp className="w-4 h-4" /> : <ArrowDown className="w-4 h-4" />}
            </Button>
          </label>
        </div>

        {/* One stacked row per applicant; vertical scrolling only. */}
        <div className={`flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-4 sm:px-5 transition-opacity ${isFetching && !isLoading ? "opacity-70" : ""}`}>
          {isLoading ? (
            <div className="space-y-3 py-2">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24 w-full" />)}</div>
          ) : error ? (
            <p className="py-10 text-center text-rose-600">{error instanceof Error ? error.message : "Failed to load applicants"}</p>
          ) : !data?.data.length ? (
            <div className="py-14 text-center">
              <Users className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <p className="font-medium text-slate-900">{status || debounced ? "No applicants match" : "No applicants yet"}</p>
              <p className="text-sm text-slate-500 mt-1">
                {status || debounced ? "Try another status or search." : "Share the job link so certified candidates can apply."}
              </p>
            </div>
          ) : (
            <ol className="divide-y divide-slate-100">
              {data.data.map(row => (
                <li key={row._id} className="py-4 grid grid-cols-[2rem_minmax(0,1fr)] gap-x-3 gap-y-3 md:grid-cols-[2rem_minmax(0,1fr)_7.5rem_minmax(0,17rem)] md:items-start">
                  <div className="pt-0.5 text-lg font-bold tabular-nums text-slate-400" aria-label={row.rank ? `Rank ${row.rank}` : "Unranked"}>
                    {row.rank ?? "—"}
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <button type="button" className="text-left font-semibold text-slate-900 hover:text-indigo-700 truncate max-w-full" onClick={() => openDrawer(row)}>
                        {row.applicant.full_name}
                      </button>
                      <StatusBadge status={row.status} />
                      {row.source === "invited" && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-violet-200 bg-violet-50 px-1.5 py-0.5 text-[11px] font-medium text-violet-700" title="Applied by accepting an invitation">
                          <Mail className="w-3 h-3" /> Invited
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-500">
                      <span className="truncate max-w-full">{row.applicant.email}</span>
                      <span>Applied {formatDate(row.createdAt)}</span>
                      {row.applicant.cv?.url && (
                        <a href={row.applicant.cv.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-blue-600 hover:underline">
                          <FileText className="w-3 h-3" /> CV
                        </a>
                      )}
                    </div>
                    <SkillBars skills={row.skills} className="mt-3 max-w-xl" />
                  </div>

                  {/* Score: under the name on small screens, its own column from md up. */}
                  <div className="col-start-2 md:col-start-auto">
                    {row.best_score === null ? (
                      <span className="text-xs text-slate-400">No submitted attempt</span>
                    ) : (
                      <button type="button" className="text-left group" title="Review answers" onClick={() => openDrawer(row, row.best_attempt_id)}>
                        <span className={`text-xl font-bold tabular-nums ${scoreClass(row.best_score)}`}>{formatPercent(row.best_score)}</span>
                        <div className="text-[11px] text-slate-400 group-hover:text-indigo-600">
                          {row.attempts} attempt{row.attempts === 1 ? "" : "s"} · review answers
                        </div>
                      </button>
                    )}
                    {/* Spec 3: the job's own min_score / skill minimums. */}
                    {row.meets_requirements === true && (
                      <span className="mt-1 inline-block rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">Meets requirements</span>
                    )}
                    {row.meets_requirements === false && (
                      <span className="mt-1 inline-block rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800" title={(row.requirement_gaps ?? []).join("; ")}>
                        Below requirements
                      </span>
                    )}
                  </div>

                  <div className="col-start-2 md:col-start-auto min-w-0">
                    <StatusControl
                      applicationId={row._id}
                      status={row.status}
                      candidate={row.applicant}
                      jobTitle={job.job_title}
                      compact
                    />
                  </div>
                </li>
              ))}
            </ol>
          )}
        </div>

        <div className="border-t border-slate-100 px-5 py-3">
          <PageControls
            page={page}
            totalPages={data?.meta.totalPages ?? 1}
            total={data?.meta.total ?? 0}
            limit={limit}
            onPage={setPage}
            onLimit={l => { setLimit(l); setPage(1) }}
            noun="applicants"
          />
        </div>
        </>)}
      </div>

      {/* Stop clicks inside the drawer from closing the panel underneath. */}
      <div onClick={e => e.stopPropagation()}>
        <CandidateDrawer
          candidate={drawer?.candidate ?? null}
          attemptId={drawer?.attemptId ?? null}
          initialTab="pipeline"
          onClose={() => setDrawer(null)}
        />
      </div>
    </div>
  )
}

function StatusPill({ label, count, active, onClick }: { label: string; count?: number; active?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm transition-colors ${
        active ? "border-indigo-300 bg-indigo-50 text-indigo-800" : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900"
      } ${count === 0 && !active ? "opacity-60" : ""}`}
    >
      {label}
      <span className={`min-w-5 rounded-full px-1.5 text-xs font-semibold tabular-nums ${active ? "bg-indigo-100" : "bg-slate-100"}`}>
        {count === undefined ? "…" : count}
      </span>
    </button>
  )
}

function PanelTabButton({ active, onClick, icon, label, count }: { active: boolean; onClick: () => void; icon: React.ReactNode; label: string; count?: number }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`-mb-px inline-flex items-center gap-1.5 border-b-2 px-3 py-2 text-sm font-medium transition-colors ${
        active ? "border-indigo-600 text-indigo-700" : "border-transparent text-slate-500 hover:text-slate-900"
      }`}
    >
      {icon} {label}
      {count !== undefined && (
        <span className={`min-w-5 rounded-full px-1.5 text-xs font-semibold tabular-nums ${active ? "bg-indigo-100" : "bg-slate-100"}`}>{count}</span>
      )}
    </button>
  )
}
