import { useEffect, useMemo, useState } from "react"
import { ArrowDown, ArrowUp, ArrowUpDown, Download, FileText, MapPin, Phone, RotateCcw, Search, Send, Users } from "lucide-react"
import { toast } from "react-toastify"
import { Input } from "../ui/input"
import { Button } from "../ui/button"
import { Badge } from "../ui/badge"
import { Skeleton } from "../ui/skeleton"
import { useAuth } from "../../context/AuthContext"
import { downloadCandidatesCsv, useCandidates } from "../../hooks/useCandidates"
import type { CandidateFilters, CandidateRow } from "../../hooks/useCandidates"
import { useDepartments, useSkills } from "../../hooks/useSettings"
import { CandidateDrawer } from "./hiring/CandidateDrawer"
import { PageControls } from "./hiring/PageControls"
import { StatusBadge } from "./hiring/StatusControl"
import { formatDate, formatPercent, PIPELINE_STATUSES, scoreClass, STATUS_LABEL } from "./hiring/pipeline"
import { formatExperience } from "../../lib/candidateProfile"
import { useAdminPermissions } from "../../lib/adminLevel"
import { InviteToJobDialog } from "./hiring/InviteToJobDialog"
import { MAX_INVITES } from "../../hooks/useInvitations"

type Draft = {
  search: string
  department: string
  result: string
  min_score: string
  max_score: string
  skill: string
  min_skill: string
  has_cv: string
  status: string
  submitted_from: string
  submitted_to: string
  location: string
  min_experience: string
}

const EMPTY: Draft = {
  search: "",
  department: "",
  result: "",
  min_score: "",
  max_score: "",
  skill: "",
  min_skill: "",
  has_cv: "",
  status: "",
  submitted_from: "",
  submitted_to: "",
  location: "",
  min_experience: "",
}

const num = (value: string) => (value.trim() === "" || Number.isNaN(Number(value)) ? undefined : Number(value))

/** Turns the form state into API filters (empty fields are omitted). */
const toFilters = (draft: Draft): CandidateFilters => ({
  search: draft.search.trim() || undefined,
  department: draft.department || undefined,
  result: (draft.result || undefined) as CandidateFilters["result"],
  min_score: num(draft.min_score),
  max_score: num(draft.max_score),
  skill: draft.skill || undefined,
  min_skill: draft.skill ? num(draft.min_skill) : undefined,
  has_cv: draft.has_cv === "" ? undefined : draft.has_cv === "yes",
  status: (draft.status || undefined) as CandidateFilters["status"],
  submitted_from: draft.submitted_from || undefined,
  submitted_to: draft.submitted_to || undefined,
  location: draft.location.trim() || undefined,
  min_experience: num(draft.min_experience),
})

const selectClass = "h-9 rounded-md border border-slate-200 bg-white px-2 text-sm text-slate-700"

const UserManagementModule: React.FC = () => {
  const { user } = useAuth()
  const { data: departments } = useDepartments()
  const { data: allSkills } = useSkills()
  const skills = useMemo(
    () => (allSkills ?? []).filter(s => s.is_active !== false).sort((a, b) => a.skill_name.localeCompare(b.skill_name)),
    [allSkills],
  )

  const [draft, setDraft] = useState<Draft>(EMPTY)
  const [filters, setFilters] = useState<CandidateFilters>({})
  const [sort, setSort] = useState("best_score")
  const [order, setOrder] = useState<"asc" | "desc">("desc")
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(20)
  const [selected, setSelected] = useState<CandidateRow | null>(null)
  const [reviewAttempt, setReviewAttempt] = useState<string | null>(null)
  const [exporting, setExporting] = useState(false)
  // Phones: filters fold behind a toggle so the list is reachable without scrolling past them.
  const [showFilters, setShowFilters] = useState(false)
  // Spec 6: multi-select → "Invite to job…" (kept across pages and filters until cleared).
  const { canManageHiring } = useAdminPermissions()
  const [picked, setPicked] = useState<Map<string, string>>(new Map())
  const [inviteOpen, setInviteOpen] = useState(false)
  const togglePick = (row: CandidateRow) =>
    setPicked(prev => {
      const next = new Map(prev)
      if (next.has(row._id)) next.delete(row._id)
      else if (next.size < MAX_INVITES) next.set(row._id, row.full_name)
      else toast.info(`You can invite up to ${MAX_INVITES} candidates at a time`)
      return next
    })

  // Debounce typing; selects apply on the next tick too, which keeps one code path.
  useEffect(() => {
    const handle = setTimeout(() => {
      setFilters(toFilters(draft))
      setPage(1)
    }, 300)
    return () => clearTimeout(handle)
  }, [draft])

  const { data, isLoading, isFetching, error } = useCandidates({
    enabled: !!user && user.role === "admin",
    ...filters,
    sort,
    order,
    page,
    limit,
  })

  const rows = data?.data ?? []
  const set = (key: keyof Draft) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setDraft(d => ({ ...d, [key]: e.target.value }))
  const activeFilterCount = Object.entries(draft).filter(([k, v]) => v !== "" && k !== "search").length

  const toggleSort = (key: string) => {
    if (sort === key) setOrder(o => (o === "asc" ? "desc" : "asc"))
    else {
      setSort(key)
      setOrder(key === "name" || key === "target_department" ? "asc" : "desc")
    }
    setPage(1)
  }

  const exportCsv = async () => {
    setExporting(true)
    try {
      await downloadCandidatesCsv({ ...filters, sort, order })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Export failed")
    } finally {
      setExporting(false)
    }
  }

  const open = (row: CandidateRow, attemptId?: string | null) => {
    setReviewAttempt(attemptId ?? null)
    setSelected(row)
  }

  const scopeName = filters.department ? departments?.find(d => d._id === filters.department)?.department_name : null
  // A skill being filtered or sorted on gets its own column; the rest stay in the compact strip.
  const focusSkillId = sort.startsWith("skill:") ? sort.slice(6) : filters.skill
  const focusSkill = skills.find(s => s._id === focusSkillId)
  const columnCount = 6 + (focusSkill ? 1 : 0) + (canManageHiring ? 1 : 0)
  const pageAllPicked = rows.length > 0 && rows.every(r => picked.has(r._id))
  const togglePagePicks = () =>
    setPicked(prev => {
      const next = new Map(prev)
      if (pageAllPicked) rows.forEach(r => next.delete(r._id))
      else rows.forEach(r => { if (next.size < MAX_INVITES) next.set(r._id, r.full_name) })
      return next
    })

  const sortOptions = [
    { value: "best_score", label: "Best score" },
    { value: "last_submitted", label: "Last submitted" },
    { value: "name", label: "Name" },
    { value: "target_department", label: "Target department" },
    { value: "attempts", label: "Attempts" },
    { value: "experience", label: "Years of experience" },
    { value: "status", label: "Pipeline stage" },
    { value: "registered", label: "Registered" },
    ...skills.map(s => ({ value: `skill:${s._id}`, label: `Skill: ${s.skill_name}` })),
  ]

  return (
    <div className="space-y-5">
      <div className="flex flex-col md:flex-row justify-between md:items-end gap-4 border-b border-slate-200 pb-5">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">Candidates</h2>
          <p className="text-slate-500 mt-1">
            Rank, filter and compare candidates by their best submitted score. Click a candidate for details and answers.
          </p>
        </div>
        <Button variant="outline" className="self-start md:self-auto" onClick={exportCsv} disabled={exporting || !data?.meta.total}>
          <Download className="w-4 h-4 mr-2" /> {exporting ? "Exporting…" : `Export CSV${data?.meta.total ? ` (${data.meta.total})` : ""}`}
        </Button>
      </div>

      {/* Filters */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))]">
          <div className="relative sm:col-span-2 lg:col-span-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <Input placeholder="Search name, email, phone, location or department…" className="pl-9" value={draft.search} onChange={set("search")} />
          </div>
          <Button
            type="button"
            variant="outline"
            className="sm:hidden"
            aria-expanded={showFilters}
            onClick={() => setShowFilters(v => !v)}
          >
            {showFilters ? "Hide filters" : `Filters${activeFilterCount ? ` (${activeFilterCount})` : ""}`}
          </Button>
          <select className={`${selectClass} ${showFilters ? "" : "hidden sm:block"}`} value={draft.department} onChange={set("department")} aria-label="Department">
            <option value="">All departments</option>
            {departments?.map(d => (
              <option key={d._id} value={d._id}>{d.department_name}</option>
            ))}
          </select>
          <select className={`${selectClass} ${showFilters ? "" : "hidden sm:block"}`} value={draft.result} onChange={set("result")} aria-label="Result">
            <option value="">Any result</option>
            <option value="pass">Passed (certified)</option>
            <option value="fail">Failed</option>
            <option value="not_taken">Not taken</option>
          </select>
          <select className={`${selectClass} ${showFilters ? "" : "hidden sm:block"}`} value={draft.status} onChange={set("status")} aria-label="Pipeline status">
            <option value="">Any pipeline status</option>
            {PIPELINE_STATUSES.map(s => (
              <option key={s} value={s}>{STATUS_LABEL[s]}</option>
            ))}
            <option value="none">Not applied to a job</option>
          </select>
        </div>
        <div className={`${showFilters ? "flex" : "hidden sm:flex"} flex-wrap items-center gap-x-5 gap-y-3 text-sm`}>
          <label className="flex flex-wrap items-center gap-1.5 text-slate-600 min-w-0">
            Score %
            <Input type="number" min={0} max={100} placeholder="min" className="h-9 w-20" value={draft.min_score} onChange={set("min_score")} />
            –
            <Input type="number" min={0} max={100} placeholder="max" className="h-9 w-20" value={draft.max_score} onChange={set("max_score")} />
          </label>
          <label className="flex flex-wrap items-center gap-1.5 text-slate-600 min-w-0">
            <select className={selectClass} value={draft.skill} onChange={set("skill")} aria-label="Skill">
              <option value="">Skill…</option>
              {skills.map(s => (
                <option key={s._id} value={s._id}>{s.skill_name}</option>
              ))}
            </select>
            ≥
            <Input type="number" min={0} max={100} placeholder="%" className="h-9 w-20" value={draft.min_skill} onChange={set("min_skill")} disabled={!draft.skill} />
          </label>
          <label className="flex items-center gap-1.5 text-slate-600 min-w-0">
            <MapPin className="w-4 h-4 text-slate-400 shrink-0" aria-hidden />
            <span className="sr-only">Location</span>
            <Input placeholder="Location, e.g. Lagos" className="h-9 w-44" value={draft.location} onChange={set("location")} maxLength={100} />
          </label>
          <label className="flex items-center gap-1.5 text-slate-600 min-w-0">
            Experience ≥
            <Input type="number" min={0} max={60} placeholder="yrs" className="h-9 w-20" value={draft.min_experience} onChange={set("min_experience")} />
            <span className="text-xs text-slate-400">yrs</span>
          </label>
          <select className={selectClass} value={draft.has_cv} onChange={set("has_cv")} aria-label="CV">
            <option value="">CV: any</option>
            <option value="yes">Has CV</option>
            <option value="no">No CV</option>
          </select>
          <fieldset className="w-full sm:w-auto min-w-0">
            <legend className="sr-only">Submitted between</legend>
            <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center sm:gap-1.5 text-slate-600">
              <span className="hidden sm:inline">Submitted</span>
              <label className="flex flex-col gap-1 sm:block min-w-0">
                <span className="text-xs sm:sr-only">Submitted from</span>
                <Input type="date" className="h-9 w-full sm:w-[10.5rem] pr-2 text-sm" value={draft.submitted_from} onChange={set("submitted_from")} />
              </label>
              <span className="hidden sm:inline" aria-hidden>–</span>
              <label className="flex flex-col gap-1 sm:block min-w-0">
                <span className="text-xs sm:sr-only">to</span>
                <Input type="date" className="h-9 w-full sm:w-[10.5rem] pr-2 text-sm" value={draft.submitted_to} onChange={set("submitted_to")} />
              </label>
            </div>
          </fieldset>
          {(activeFilterCount > 0 || draft.search) && (
            <Button variant="ghost" size="sm" onClick={() => setDraft(EMPTY)}>
              <RotateCcw className="w-4 h-4 mr-1" /> Reset
            </Button>
          )}
        </div>
        {scopeName && (
          <p className="text-xs text-slate-500">Scores, attempts and dates are for <strong>{scopeName}</strong> attempts only. Skill % always covers all submitted attempts.</p>
        )}
      </div>

      {/* Table */}
      <div className={`rounded-xl border border-slate-200 bg-white overflow-hidden transition-opacity ${isFetching && !isLoading ? "opacity-70" : ""}`}>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-2.5 text-sm text-slate-600">
          <span className="flex flex-wrap items-center gap-2">
            {data ? `${data.meta.total} candidate${data.meta.total === 1 ? "" : "s"}` : "Loading…"}
            {canManageHiring && picked.size > 0 && (
              <span className="inline-flex flex-wrap items-center gap-2 rounded-md bg-indigo-50 px-2 py-1 text-indigo-800">
                <strong>{picked.size} selected</strong>
                <Button size="sm" className="h-7 bg-indigo-600 hover:bg-indigo-700 text-white" onClick={() => setInviteOpen(true)}>
                  <Send className="w-3.5 h-3.5 mr-1" /> Invite to job…
                </Button>
                <button type="button" className="text-xs underline" onClick={() => setPicked(new Map())}>Clear</button>
              </span>
            )}
          </span>
          <label className="flex items-center gap-2">
            Sort by
            <select className={selectClass} value={sort} onChange={e => { const v = e.target.value; setSort(v); setOrder(v === "name" || v === "target_department" ? "asc" : "desc"); setPage(1) }}>
              {sortOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
            <Button variant="outline" size="sm" aria-label="Toggle sort order" onClick={() => { setOrder(o => (o === "asc" ? "desc" : "asc")); setPage(1) }}>
              {order === "asc" ? <ArrowUp className="w-4 h-4" /> : <ArrowDown className="w-4 h-4" />}
            </Button>
          </label>
        </div>
        <table className="hidden sm:table w-full table-fixed text-sm text-left">
          <thead className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wide border-b border-slate-200">
            <tr>
              {canManageHiring && (
                <th className="w-10 px-3 py-2.5">
                  <input type="checkbox" checked={pageAllPicked} onChange={togglePagePicks} disabled={rows.length === 0} aria-label="Select all candidates on this page" />
                </th>
              )}
              <SortHeader label="Candidate" field="name" sort={sort} order={order} onSort={toggleSort} />
              <SortHeader label="Target dept." field="target_department" sort={sort} order={order} onSort={toggleSort} className="hidden lg:table-cell w-44" />
              <SortHeader label="Best score" field="best_score" sort={sort} order={order} onSort={toggleSort} className="w-36 lg:w-44" />
              {focusSkill && (
                <SortHeader label={focusSkill.skill_name} field={`skill:${focusSkill._id}`} sort={sort} order={order} onSort={toggleSort} className="w-24 bg-indigo-50/60 text-indigo-700" />
              )}
              <th className="hidden md:table-cell w-[16.5rem] px-3 py-2.5 font-medium">Skills</th>
              <SortHeader label="Pipeline" field="status" sort={sort} order={order} onSort={toggleSort} className="w-28" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {isLoading ? (
              Array.from({ length: 8 }).map((_, i) => (
                <tr key={i}>
                  <td colSpan={columnCount} className="px-3 py-3"><Skeleton className="h-8 w-full" /></td>
                </tr>
              ))
            ) : error ? (
              <tr>
                <td colSpan={columnCount} className="px-3 py-12 text-center text-rose-600">
                  {error instanceof Error ? error.message : "Failed to load candidates"}
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={columnCount} className="px-3 py-16 text-center">
                  <Users className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                  <p className="font-medium text-slate-900">No candidates match</p>
                  <p className="text-slate-500">Try removing a filter.</p>
                </td>
              </tr>
            ) : (
              rows.map(row => {
                const focusPct = focusSkill ? row.skills.find(k => k.skill_id === focusSkill._id)?.percentage ?? null : null
                return (
                  <tr key={row._id} className={`hover:bg-slate-50 cursor-pointer align-top ${picked.has(row._id) ? "bg-indigo-50/40" : ""}`} onClick={() => open(row)}>
                    {canManageHiring && (
                      <td className="px-3 py-3" onClick={e => e.stopPropagation()}>
                        <input type="checkbox" checked={picked.has(row._id)} onChange={() => togglePick(row)} aria-label={`Select ${row.full_name}`} />
                      </td>
                    )}
                    <td className="px-3 py-3 min-w-0">
                      <button type="button" className="block max-w-full truncate text-left font-medium text-slate-900 hover:text-indigo-700" onClick={e => { e.stopPropagation(); open(row) }}>
                        {row.full_name}
                      </button>
                      <div className="text-xs text-slate-500 truncate">{row.email}</div>
                      <ContactLine row={row} className="mt-0.5" />
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-slate-400">
                        <span className="lg:hidden truncate">{row.target_department?.department_name ?? "No target"}</span>
                        {row.cv ? (
                          <a href={row.cv.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 text-blue-600 hover:underline" title={row.cv.filename} onClick={e => e.stopPropagation()}>
                            <FileText className="w-3 h-3" /> CV
                          </a>
                        ) : (
                          <span>No CV</span>
                        )}
                      </div>
                      <SkillStrip skills={row.skills} className="mt-2 md:hidden" />
                    </td>
                    <td className="hidden lg:table-cell px-3 py-3 text-slate-700 truncate">{row.target_department?.department_name ?? "—"}</td>
                    <td className="px-3 py-3">
                      {row.best_score === null ? (
                        <span className="text-xs text-slate-400">Not taken</span>
                      ) : (
                        <button
                          type="button"
                          className="text-left"
                          title="Review answers of this attempt"
                          onClick={e => { e.stopPropagation(); open(row, row.best_attempt_id) }}
                        >
                          <span className={`font-semibold tabular-nums ${scoreClass(row.best_score)}`}>{formatPercent(row.best_score)}</span>{" "}
                          <Badge variant={row.best_result === "pass" ? "success" : "destructive"} className="h-4 px-1 text-[9px] uppercase align-middle">
                            {row.best_result === "pass" ? "Pass" : "Fail"}
                          </Badge>
                          <div className="text-[11px] text-slate-400 truncate">
                            {row.attempts} attempt{row.attempts === 1 ? "" : "s"} · {formatDate(row.last_submitted_at)}
                          </div>
                          {!filters.department && row.score_department && (
                            <div className="text-[11px] text-slate-400 truncate">{row.score_department.department_name}</div>
                          )}
                        </button>
                      )}
                    </td>
                    {focusSkill && (
                      <td className={`px-3 py-3 bg-indigo-50/40 font-semibold tabular-nums ${scoreClass(focusPct)}`}>{formatPercent(focusPct)}</td>
                    )}
                    <td className="hidden md:table-cell px-3 py-3">
                      <SkillStrip skills={row.skills} focus={focusSkill?._id} />
                    </td>
                    <td className="px-3 py-3"><StatusBadge status={row.pipeline_status} /></td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>

        {/* Phones: one card per candidate instead of a squeezed table. */}
        <ul className="sm:hidden divide-y divide-slate-100">
          {isLoading ? (
            Array.from({ length: 5 }).map((_, i) => <li key={i} className="p-4"><Skeleton className="h-20 w-full" /></li>)
          ) : error ? (
            <li className="p-8 text-center text-rose-600">{error instanceof Error ? error.message : "Failed to load candidates"}</li>
          ) : rows.length === 0 ? (
            <li className="p-10 text-center">
              <Users className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <p className="font-medium text-slate-900">No candidates match</p>
              <p className="text-sm text-slate-500">Try removing a filter.</p>
            </li>
          ) : (
            rows.map(row => (
              <li key={row._id} className="flex items-start">
                {canManageHiring && (
                  <input type="checkbox" className="ml-4 mt-5 shrink-0" checked={picked.has(row._id)} onChange={() => togglePick(row)} aria-label={`Select ${row.full_name}`} />
                )}
                <button type="button" onClick={() => open(row)} className="flex-1 min-w-0 text-left p-4 active:bg-slate-50">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 truncate">{row.full_name}</div>
                      <div className="text-xs text-slate-500 truncate">{row.email}</div>
                      <ContactLine row={row} className="mt-1" />
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-500">
                        <span>{row.target_department?.department_name ?? "No target"}</span>
                        <span aria-hidden>·</span>
                        <span>{row.cv ? "CV" : "No CV"}</span>
                        {row.pipeline_status && <StatusBadge status={row.pipeline_status} />}
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      {row.best_score === null ? (
                        <span className="text-xs text-slate-400">Not taken</span>
                      ) : (
                        <>
                          <div className={`text-xl font-bold tabular-nums leading-none ${scoreClass(row.best_score)}`}>{formatPercent(row.best_score)}</div>
                          <div className="mt-1 text-[11px] text-slate-400">
                            {row.best_result === "pass" ? "Pass" : "Fail"} · {row.attempts} attempt{row.attempts === 1 ? "" : "s"}
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                  <SkillStrip skills={row.skills} focus={focusSkill?._id} className="mt-3" />
                </button>
              </li>
            ))
          )}
        </ul>
        <div className="border-t border-slate-100 px-4 py-3">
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
      </div>

      <InviteToJobDialog
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        candidates={[...picked].map(([_id, full_name]) => ({ _id, full_name }))}
      />

      <CandidateDrawer
        candidate={selected}
        attemptId={reviewAttempt}
        onClose={() => { setSelected(null); setReviewAttempt(null) }}
      />
    </div>
  )
}

export default UserManagementModule

/** Phone, location and experience under the candidate's name; dashes are left out when unknown. */
function ContactLine({ row, className = "" }: { row: CandidateRow; className?: string }) {
  const experience = formatExperience(row.years_experience)
  if (!row.phone && !row.location && !experience) return null
  return (
    <div className={`flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-slate-500 min-w-0 ${className}`}>
      {row.phone && (
        <span className="inline-flex items-center gap-0.5 whitespace-nowrap"><Phone className="w-3 h-3" aria-hidden /> {row.phone}</span>
      )}
      {row.location && (
        <span className="inline-flex items-center gap-0.5 min-w-0"><MapPin className="w-3 h-3 shrink-0" aria-hidden /> <span className="truncate">{row.location}</span></span>
      )}
      {experience && <span className="whitespace-nowrap">{experience} exp.</span>}
    </div>
  )
}

function SortHeader({
  label,
  field,
  sort,
  order,
  onSort,
  className = "",
}: {
  label: string
  field: string
  sort: string
  order: "asc" | "desc"
  onSort: (field: string) => void
  className?: string
}) {
  const active = sort === field
  const Icon = !active ? ArrowUpDown : order === "asc" ? ArrowUp : ArrowDown
  return (
    <th className={`px-3 py-2.5 font-medium whitespace-nowrap truncate ${className}`} aria-sort={active ? (order === "asc" ? "ascending" : "descending") : "none"}>
      <button
        type="button"
        onClick={() => onSort(field)}
        className={`inline-flex items-center gap-1 uppercase hover:text-slate-900 ${active ? "text-slate-900" : ""}`}
      >
        {label}
        <Icon className={`w-3 h-3 ${active ? "" : "opacity-40"}`} />
      </button>
    </th>
  )
}

/** "Truth-Telling" → "TT", "Integrity" → "INT" (so "Trust" and "Truth-Telling" don't collide). */
const skillAbbrev = (name: string) => {
  const words = name.split(/[\s\-&/]+/).filter(Boolean)
  return (words.length > 1 ? words.map(w => w[0]).join("").slice(0, 3) : name.slice(0, 3)).toUpperCase()
}

/** All skills as one row of small colour-coded cells; hover (or screen reader) gives name and %. */
function SkillStrip({ skills, focus, className = "" }: { skills: CandidateRow["skills"]; focus?: string; className?: string }) {
  if (!skills.some(s => s.percentage !== null)) return <span className={`text-xs text-slate-400 ${className}`}>Not assessed</span>
  const cell = (pct: number | null) =>
    pct === null ? "bg-slate-50 text-slate-300" : pct >= 80 ? "bg-emerald-100 text-emerald-800" : pct >= 50 ? "bg-blue-50 text-blue-800" : "bg-rose-50 text-rose-700"
  return (
    <ul className={`flex flex-wrap gap-1 ${className}`} aria-label="Skill scores">
      {skills.map(s => (
        <li
          key={s.skill_id}
          title={`${s.skill_name}: ${s.percentage === null ? "not tested" : formatPercent(s.percentage)}`}
          aria-label={`${s.skill_name} ${s.percentage === null ? "not tested" : formatPercent(s.percentage)}`}
          className={`w-[1.6rem] rounded text-center leading-tight py-0.5 ${cell(s.percentage)} ${focus === s.skill_id ? "ring-2 ring-indigo-400" : ""}`}
        >
          <div className="text-[8px] uppercase tracking-tight opacity-70">{skillAbbrev(s.skill_name)}</div>
          <div className="text-[10px] font-semibold tabular-nums">{s.percentage === null ? "–" : Math.round(s.percentage)}</div>
        </li>
      ))}
    </ul>
  )
}
