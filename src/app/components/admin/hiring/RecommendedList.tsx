import { useEffect, useState } from "react"
import { ArrowDown, ArrowUp, CalendarCheck, FileText, MapPin, Search, Sparkles, UserPlus } from "lucide-react"
import { Button } from "../../ui/button"
import { Input } from "../../ui/input"
import { Skeleton } from "../../ui/skeleton"
import { MAX_INVITES, useRecommended } from "../../../hooks/useInvitations"
import type { InvitationType, RecommendedCandidate, RecommendedSort } from "../../../hooks/useInvitations"
import { useAdminPermissions } from "../../../lib/adminLevel"
import { formatExperience } from "../../../lib/candidateProfile"
import type { DrawerCandidate } from "./CandidateDrawer"
import { InviteDialog } from "./InviteDialog"
import { InviteStatusBadge } from "./InviteStatusList"
import { PageControls } from "./PageControls"
import { SkillBars } from "./SkillBars"
import { formatDate, formatPercent, scoreClass } from "./pipeline"

const SORTS: { value: RecommendedSort; label: string }[] = [
  { value: "score", label: "Score" },
  { value: "submitted", label: "Passed date" },
  { value: "experience", label: "Experience" },
  { value: "name", label: "Name" },
]

/**
 * Candidates who passed the job's department assessment but haven't applied (and have no pending
 * invite), ranked by best score. Select one or many and invite them to apply or to interview.
 */
export function RecommendedList({
  job,
  onOpenCandidate,
}: {
  job: { _id: string; job_title: string; is_active?: boolean }
  onOpenCandidate: (candidate: DrawerCandidate, attemptId: string | null) => void
}) {
  const { canManageHiring } = useAdminPermissions()
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(20)
  const [sort, setSort] = useState<RecommendedSort>("score")
  const [order, setOrder] = useState<"asc" | "desc">("desc")
  const [search, setSearch] = useState("")
  const [debounced, setDebounced] = useState("")
  const [minScore, setMinScore] = useState("")
  const [selected, setSelected] = useState<Map<string, string>>(new Map())
  const [invite, setInvite] = useState<{ type: InvitationType; ids: [string, string][] } | null>(null)

  useEffect(() => {
    const t = setTimeout(() => { setDebounced(search); setPage(1) }, 300)
    return () => clearTimeout(t)
  }, [search])

  const min = minScore.trim() === "" || Number.isNaN(Number(minScore)) ? undefined : Number(minScore)
  const { data, isLoading, isFetching, error } = useRecommended(job._id, {
    page,
    limit,
    sort,
    order,
    search: debounced || undefined,
    min_score: min,
  })
  const rows = data?.data ?? []
  const jobOpen = data?.meta.job.is_active ?? job.is_active ?? true
  const canInvite = canManageHiring && jobOpen

  const toggle = (row: RecommendedCandidate) =>
    setSelected(prev => {
      const next = new Map(prev)
      if (next.has(row.candidate._id)) next.delete(row.candidate._id)
      else if (next.size < MAX_INVITES) next.set(row.candidate._id, row.candidate.full_name)
      return next
    })
  const allOnPage = rows.length > 0 && rows.every(r => selected.has(r.candidate._id))
  const togglePage = () =>
    setSelected(prev => {
      const next = new Map(prev)
      if (allOnPage) rows.forEach(r => next.delete(r.candidate._id))
      else rows.forEach(r => { if (next.size < MAX_INVITES) next.set(r.candidate._id, r.candidate.full_name) })
      return next
    })

  const openInvite = (type: InvitationType, ids: [string, string][]) => setInvite({ type, ids })

  const toDrawer = (row: RecommendedCandidate): DrawerCandidate => ({
    ...row.candidate,
    target_department: row.candidate.target_department
      ? { _id: row.candidate.target_department._id, department_name: row.candidate.target_department.department_name ?? "" }
      : null,
  })

  return (
    <div className="flex flex-col min-h-0 flex-1">
      <div className="px-4 sm:px-5 pt-3 pb-2 space-y-2">
        <p className="text-sm text-slate-600 flex items-start gap-2">
          <Sparkles className="w-4 h-4 mt-0.5 shrink-0 text-amber-500" />
          <span>
            {data ? (
              <>
                <strong className="text-slate-900">{data.summary.eligible}</strong> candidate{data.summary.eligible === 1 ? "" : "s"} passed the{" "}
                <strong>{data.meta.job.department.department_name}</strong> assessment but haven't applied
                {data.summary.pending_invites > 0 && <> · {data.summary.pending_invites} already invited (see Invited)</>}
                {data.meta.requirements?.min_score ? <> · this job needs {data.meta.requirements.min_score}%+</> : null}
                {(data.summary.below_requirements ?? 0) > 0 && (
                  <> · {data.summary.below_requirements} passed but below this job's requirements (not listed)</>
                )}.
                {data.meta.warning && <span className="mt-1 block font-medium text-amber-700">{data.meta.warning}</span>}
              </>
            ) : (
              "Loading candidates who passed but haven't applied…"
            )}
          </span>
        </p>
        {!jobOpen && <p className="rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-800">This job is closed. Open it to send invites.</p>}
        <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
          <div className="relative flex-1 min-w-0">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <Input className="pl-9 h-9" placeholder="Search name, email, phone, location…" value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <label className="flex items-center gap-1.5 text-sm text-slate-600">
            Score ≥
            <Input type="number" min={0} max={100} className="h-9 w-20" placeholder="%" value={minScore} onChange={e => { setMinScore(e.target.value); setPage(1) }} />
          </label>
          <label className="flex items-center gap-2 text-sm text-slate-600">
            Sort
            <select
              className="h-9 rounded-md border border-slate-200 bg-white px-2 text-sm"
              value={sort}
              onChange={e => { const v = e.target.value as RecommendedSort; setSort(v); setOrder(v === "name" ? "asc" : "desc"); setPage(1) }}
            >
              {SORTS.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
            <Button variant="outline" size="sm" aria-label="Toggle sort order" onClick={() => { setOrder(o => (o === "asc" ? "desc" : "asc")); setPage(1) }}>
              {order === "asc" ? <ArrowUp className="w-4 h-4" /> : <ArrowDown className="w-4 h-4" />}
            </Button>
          </label>
        </div>
        {canInvite && (
          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm">
            <label className="flex items-center gap-2 text-slate-600">
              <input type="checkbox" checked={allOnPage} onChange={togglePage} disabled={rows.length === 0} aria-label="Select all on this page" />
              {selected.size ? <strong className="text-slate-900">{selected.size} selected</strong> : "Select candidates"}
            </label>
            {selected.size > 0 && (
              <button type="button" className="text-xs text-slate-500 underline" onClick={() => setSelected(new Map())}>Clear</button>
            )}
            <div className="flex flex-wrap gap-2 sm:ml-auto">
              <Button size="sm" variant="outline" disabled={!selected.size} onClick={() => openInvite("apply", [...selected])}>
                <UserPlus className="w-4 h-4 mr-1.5" /> Invite to apply
              </Button>
              <Button size="sm" className="bg-indigo-600 hover:bg-indigo-700 text-white" disabled={!selected.size} onClick={() => openInvite("interview", [...selected])}>
                <CalendarCheck className="w-4 h-4 mr-1.5" /> Invite to interview
              </Button>
            </div>
          </div>
        )}
      </div>

      <div className={`flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-4 sm:px-5 transition-opacity ${isFetching && !isLoading ? "opacity-70" : ""}`}>
        {isLoading ? (
          <div className="space-y-3 py-2">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24 w-full" />)}</div>
        ) : error ? (
          <p className="py-10 text-center text-rose-600">{error instanceof Error ? error.message : "Failed to load recommended candidates"}</p>
        ) : rows.length === 0 ? (
          <div className="py-14 text-center">
            <Sparkles className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <p className="font-medium text-slate-900">{debounced || min !== undefined ? "No one matches" : "No one to recommend yet"}</p>
            <p className="text-sm text-slate-500 mt-1">
              {debounced || min !== undefined
                ? "Try another search or a lower score."
                : "Everyone who passed this department's assessment has applied or already has a pending invite."}
            </p>
          </div>
        ) : (
          <ol className="divide-y divide-slate-100">
            {rows.map(row => {
              const c = row.candidate
              const checked = selected.has(c._id)
              return (
                <li
                  key={c._id}
                  className={`py-4 grid gap-x-3 gap-y-3 ${canInvite ? "grid-cols-[1.25rem_2rem_minmax(0,1fr)] md:grid-cols-[1.25rem_2rem_minmax(0,1fr)_7rem_auto]" : "grid-cols-[2rem_minmax(0,1fr)] md:grid-cols-[2rem_minmax(0,1fr)_7rem]"} md:items-start`}
                >
                  {canInvite && (
                    <input
                      type="checkbox"
                      className="mt-1.5"
                      checked={checked}
                      onChange={() => toggle(row)}
                      aria-label={`Select ${c.full_name}`}
                    />
                  )}
                  <div className="pt-0.5 text-lg font-bold tabular-nums text-slate-400" aria-label={`Rank ${row.rank}`}>{row.rank ?? "—"}</div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <button type="button" className="text-left font-semibold text-slate-900 hover:text-indigo-700 truncate max-w-full" onClick={() => onOpenCandidate(toDrawer(row), null)}>
                        {c.full_name}
                      </button>
                      {row.last_invite && (
                        <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                          Last invite <InviteStatusBadge status={row.last_invite.status} /> {formatDate(row.last_invite.createdAt)}
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-500">
                      <span className="truncate max-w-full">{c.email}</span>
                      {c.location && <span className="inline-flex items-center gap-0.5"><MapPin className="w-3 h-3" /> {c.location}</span>}
                      {c.years_experience != null && <span>{formatExperience(c.years_experience)}</span>}
                      <span>Passed {formatDate(row.best_submitted_at)}</span>
                      {c.cv?.url && (
                        <a href={c.cv.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-blue-600 hover:underline">
                          <FileText className="w-3 h-3" /> CV
                        </a>
                      )}
                    </div>
                    <SkillBars skills={row.skills} className="mt-3 max-w-xl" />
                  </div>
                  <div className={canInvite ? "col-start-3 md:col-start-auto" : "col-start-2 md:col-start-auto"}>
                    <button type="button" className="text-left group" title="Review answers" onClick={() => onOpenCandidate(toDrawer(row), row.best_attempt_id)}>
                      <span className={`text-xl font-bold tabular-nums ${scoreClass(row.best_score)}`}>{formatPercent(row.best_score)}</span>
                      <div className="text-[11px] text-slate-400 group-hover:text-indigo-600">
                        {row.attempts} attempt{row.attempts === 1 ? "" : "s"} · review answers
                      </div>
                    </button>
                  </div>
                  {canInvite && (
                    <div className="col-start-3 md:col-start-auto flex flex-wrap gap-1.5">
                      <Button size="sm" variant="outline" onClick={() => openInvite("apply", [[c._id, c.full_name]])}>Invite to apply</Button>
                      <Button size="sm" className="bg-indigo-600 hover:bg-indigo-700 text-white" onClick={() => openInvite("interview", [[c._id, c.full_name]])}>
                        Interview
                      </Button>
                    </div>
                  )}
                </li>
              )
            })}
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
          noun="candidates"
        />
      </div>

      {invite && data && (
        <InviteDialog
          open
          onClose={() => setInvite(null)}
          job={{ _id: job._id, job_title: data.meta.job.job_title, department_name: data.meta.job.department.department_name }}
          recipients={invite.ids.map(([_id, full_name]) => ({ _id, full_name }))}
          defaultType={invite.type}
          onDone={res => {
            // Invited people drop off this list; forget them.
            setSelected(prev => {
              const next = new Map(prev)
              for (const r of res.results) if (r.outcome !== "skipped") next.delete(r.candidate_id)
              return next
            })
          }}
        />
      )}
    </div>
  )
}
