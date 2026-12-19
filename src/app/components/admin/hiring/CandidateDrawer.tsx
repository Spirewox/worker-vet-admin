import { useEffect, useState } from "react"
import { toast } from "react-toastify"
import { AlertTriangle, Briefcase, CheckCircle2, Clock, FileText, Linkedin, Mail, MapPin, MessageSquare, Phone, Send, TrendingUp, UserRound, XCircle } from "lucide-react"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "../../ui/sheet"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../../ui/tabs"
import { Skeleton } from "../../ui/skeleton"
import { Button } from "../../ui/button"
import { Badge } from "../../ui/badge"
import {
  useAddApplicationNote,
  useAttemptAnswers,
  useCandidateApplications,
  useCandidateAttempts,
  useCandidateSkills,
} from "../../../hooks/useCandidates"
import type { CandidateApplication, CandidateAttempt, IntegrityFlag } from "../../../hooks/useCandidates"
import { formatDate, formatDuration, formatPercent, initials, scoreClass, STATUS_LABEL } from "./pipeline"
import { StatusBadge, StatusControl } from "./StatusControl"
import { SkillRadar } from "./SkillRadar"
import { useAdminPermissions } from "../../../lib/adminLevel"
import { InviteStatusList } from "./InviteStatusList"
import { InviteToJobDialog } from "./InviteToJobDialog"
import {
  AVAILABILITY_LABEL,
  EDUCATION_LABEL,
  formatExperience,
  formatNaira,
  safeLinkedIn,
} from "../../../lib/candidateProfile"
import type { CandidateProfileFacts } from "../../../lib/candidateProfile"

export interface DrawerCandidate extends CandidateProfileFacts {
  _id: string
  full_name: string
  email: string
  phone?: string | null
  cv?: { filename: string; url: string } | null
  target_department?: { _id: string; department_name: string } | null
}

interface CandidateDrawerProps {
  candidate: DrawerCandidate | null
  onClose: () => void
  /** Open straight on this attempt's answer review. */
  attemptId?: string | null
  /** Open on the pipeline tab, e.g. from a job's applicant list. */
  initialTab?: "overview" | "answers" | "pipeline"
}

/** Candidate detail: summary, skills, attempts, answer-by-answer review, pipeline and notes. */
export function CandidateDrawer({ candidate, onClose, attemptId, initialTab = "overview" }: CandidateDrawerProps) {
  const [tab, setTab] = useState<string>(initialTab)
  const [reviewId, setReviewId] = useState<string | null>(attemptId ?? null)
  const [inviting, setInviting] = useState(false)
  const { canManageHiring } = useAdminPermissions()

  useEffect(() => {
    setTab(attemptId ? "answers" : initialTab)
    setReviewId(attemptId ?? null)
  }, [candidate?._id, attemptId, initialTab])

  const candidateId = candidate?._id
  const { data: skills, isLoading: skillsLoading } = useCandidateSkills(candidateId ?? "")
  const { data: attempts, isLoading: attemptsLoading } = useCandidateAttempts(candidateId)
  const { data: applications, isLoading: applicationsLoading } = useCandidateApplications(candidateId)

  const submitted = (attempts ?? []).filter(a => a.can_review)
  const selectedReview = reviewId ?? submitted[0]?._id ?? null

  const openReview = (id: string) => {
    setReviewId(id)
    setTab("answers")
  }

  return (
    <Sheet open={!!candidate} onOpenChange={open => { if (!open) onClose() }}>
      <SheetContent side="right" className="w-full sm:max-w-3xl p-0 gap-0 overflow-hidden">
        {candidate && (
          <>
            <SheetHeader className="border-b border-slate-100 bg-slate-50/60 p-6 pr-12">
              <div className="flex items-start gap-4">
                <div className="w-11 h-11 shrink-0 rounded-full bg-slate-200 flex items-center justify-center text-slate-700 font-bold">
                  {initials(candidate.full_name)}
                </div>
                <div className="min-w-0 space-y-1">
                  <SheetTitle className="text-lg text-slate-900">{candidate.full_name}</SheetTitle>
                  <SheetDescription asChild>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-500">
                      <span className="flex items-center gap-1"><Mail className="w-3.5 h-3.5" /> {candidate.email}</span>
                      {candidate.phone && (
                        <a href={`tel:${candidate.phone}`} className="flex items-center gap-1 hover:text-slate-800"><Phone className="w-3.5 h-3.5" /> {candidate.phone}</a>
                      )}
                      {candidate.location && <span className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5" /> {candidate.location}</span>}
                      <span className="flex items-center gap-1"><Briefcase className="w-3.5 h-3.5" /> {candidate.target_department?.department_name ?? "No target department"}</span>
                      {candidate.cv?.url && (
                        <a href={candidate.cv.url} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-blue-600 hover:underline">
                          <FileText className="w-3.5 h-3.5" /> CV
                        </a>
                      )}
                    </div>
                  </SheetDescription>
                  {canManageHiring && (
                    <Button size="sm" variant="outline" className="mt-2" onClick={() => setInviting(true)}>
                      <Send className="w-3.5 h-3.5 mr-1.5" /> Invite to…
                    </Button>
                  )}
                </div>
              </div>
            </SheetHeader>

            <Tabs value={tab} onValueChange={setTab} className="flex-1 min-h-0 flex flex-col gap-0">
              <TabsList className="mx-6 mt-4">
                <TabsTrigger value="overview">Overview</TabsTrigger>
                <TabsTrigger value="answers">Answer review</TabsTrigger>
                <TabsTrigger value="pipeline">
                  Pipeline {applications?.length ? `(${applications.length})` : ""}
                </TabsTrigger>
              </TabsList>

              <div className="flex-1 min-h-0 overflow-y-auto p-6">
                <TabsContent value="overview" className="space-y-8 mt-0">
                  <div className="grid grid-cols-3 gap-3">
                    <Stat label="Submitted attempts" loading={skillsLoading} value={skills?.total_assessments ?? 0} />
                    <Stat label="Pass rate" loading={skillsLoading} value={formatPercent(skills?.pass_rate ?? 0)} className="text-emerald-600" />
                    <Stat label="Avg. score" loading={skillsLoading} value={formatPercent(skills?.avg_score ?? 0)} className="text-blue-600" />
                  </div>

                  <ProfileFacts candidate={candidate} />

                  <section>
                    <SectionTitle icon={<TrendingUp className="w-4 h-4" />}>Skill profile</SectionTitle>
                    {!skillsLoading && skills?.skills && (
                      <SkillRadar skills={skills.skills} name={candidate.full_name.split(" ").slice(0, 2).join(" ")} />
                    )}
                    <div className="space-y-3 mt-4">
                      {skillsLoading
                        ? Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-6 w-full" />)
                        : skills?.skills?.map(stat => (
                            <div key={stat.skill_id} className="space-y-1">
                              <div className="flex justify-between text-sm">
                                <span className="font-medium text-slate-700">{stat.skill_name}</span>
                                <span className="font-mono text-slate-500">{stat.message ? "Not yet tested" : formatPercent(stat.percentage)}</span>
                              </div>
                              <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${(stat.percentage ?? 0) >= 80 ? "bg-emerald-500" : (stat.percentage ?? 0) >= 50 ? "bg-blue-500" : "bg-amber-500"}`}
                                  style={{ width: `${stat.percentage ?? 0}%` }}
                                />
                              </div>
                            </div>
                          ))}
                    </div>
                  </section>

                  <section>
                    <SectionTitle icon={<Clock className="w-4 h-4" />}>Attempt history</SectionTitle>
                    <AttemptTable attempts={attempts} loading={attemptsLoading} onReview={openReview} />
                  </section>
                </TabsContent>

                <TabsContent value="answers" className="mt-0">
                  {attemptsLoading ? (
                    <Skeleton className="h-9 w-72" />
                  ) : submitted.length === 0 ? (
                    <Empty>No submitted attempts to review.</Empty>
                  ) : (
                    <div className="space-y-4">
                      <select
                        className="h-9 w-full sm:w-auto rounded-md border border-slate-200 bg-white px-2 text-sm"
                        value={selectedReview ?? ""}
                        onChange={e => setReviewId(e.target.value)}
                        aria-label="Attempt to review"
                      >
                        {submitted.map(a => (
                          <option key={a._id} value={a._id}>
                            {a.department_name ?? "Unknown"} · {formatDate(a.submitted_at)} · {formatPercent(a.percentage)} {a.result === "pass" ? "PASS" : "FAIL"}
                          </option>
                        ))}
                      </select>
                      {selectedReview && <AnswerReview attemptId={selectedReview} />}
                    </div>
                  )}
                </TabsContent>

                <TabsContent value="pipeline" className="mt-0 space-y-4">
                  {applicationsLoading ? (
                    Array.from({ length: 2 }).map((_, i) => <Skeleton key={i} className="h-32 w-full" />)
                  ) : !applications?.length ? (
                    <Empty>This candidate has not applied to any job yet. Pipeline status is tracked per job application.</Empty>
                  ) : (
                    applications.map(app => <ApplicationCard key={app._id} application={app} candidate={candidate} />)
                  )}
                  <section className="pt-2">
                    <SectionTitle icon={<Send className="w-4 h-4" />}>Invitations</SectionTitle>
                    <InviteStatusList candidateId={candidate._id} compact />
                  </section>
                </TabsContent>
              </div>
            </Tabs>
          </>
        )}
      </SheetContent>
      {candidate && (
        <InviteToJobDialog
          open={inviting}
          onClose={() => setInviting(false)}
          candidates={[{ _id: candidate._id, full_name: candidate.full_name }]}
        />
      )}
    </Sheet>
  )
}

function Stat({ label, value, loading, className = "text-slate-900" }: { label: string; value: string | number; loading?: boolean; className?: string }) {
  return (
    <div className="bg-slate-50 p-3 rounded-lg border border-slate-100">
      <p className="text-[11px] text-slate-500 uppercase font-semibold tracking-wide">{label}</p>
      {loading ? <Skeleton className="h-7 w-16 mt-1" /> : <p className={`text-xl font-bold mt-1 ${className}`}>{value}</p>}
    </div>
  )
}

function SectionTitle({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-3 flex items-center gap-2">
      {icon} {children}
    </h4>
  )
}

function Empty({ children }: { children: React.ReactNode }) {
  return <div className="text-center py-10 text-sm text-slate-400 border border-dashed border-slate-200 rounded-lg">{children}</div>
}

function AttemptTable({ attempts, loading, onReview }: { attempts?: CandidateAttempt[]; loading: boolean; onReview: (id: string) => void }) {
  return (
    <div className="border rounded-lg overflow-x-auto">
      <table className="w-full text-sm text-left">
        <thead className="bg-slate-50 text-slate-500 text-xs uppercase">
          <tr>
            <th className="px-3 py-2 font-medium">Submitted</th>
            <th className="px-3 py-2 font-medium">Department</th>
            <th className="px-3 py-2 font-medium">Score</th>
            <th className="px-3 py-2 font-medium">Time taken</th>
            <th className="px-3 py-2 font-medium">Result</th>
            <th className="px-3 py-2 font-medium">Integrity</th>
            <th className="px-3 py-2" />
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {loading ? (
            Array.from({ length: 3 }).map((_, i) => (
              <tr key={i}><td colSpan={7} className="px-3 py-2"><Skeleton className="h-5 w-full" /></td></tr>
            ))
          ) : !attempts?.length ? (
            <tr><td colSpan={7} className="px-3 py-8 text-center text-slate-400">No attempts yet</td></tr>
          ) : (
            attempts.map(a => (
              <tr key={a._id} className={a.can_review ? "" : "text-slate-400"}>
                <td className="px-3 py-2 whitespace-nowrap">{a.can_review ? formatDate(a.submitted_at, true) : a.status === "in_progress" ? "In progress" : "Expired"}</td>
                <td className="px-3 py-2">{a.department_name ?? "—"}</td>
                <td className={`px-3 py-2 font-medium ${scoreClass(a.percentage)}`}>
                  {a.can_review ? `${a.total_score}/${a.max_score} (${formatPercent(a.percentage)})` : "—"}
                </td>
                <td className="px-3 py-2">{formatDuration(a.time_taken_seconds)}</td>
                <td className="px-3 py-2">
                  {a.result ? <Badge variant={a.result === "pass" ? "success" : "destructive"}>{a.result.toUpperCase()}</Badge> : <span>—</span>}
                  {a.result && a.pass_mark ? <span className="ml-1 text-[11px] text-slate-400">at {a.pass_mark}%</span> : null}
                </td>
                <td className="px-3 py-2"><IntegrityBadge integrity={a.integrity} compact /></td>
                <td className="px-3 py-2 text-right">
                  {a.can_review && (
                    <Button variant="ghost" size="sm" className="text-indigo-600" onClick={() => onReview(a._id)}>
                      Review answers
                    </Button>
                  )}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  )
}

function AnswerReview({ attemptId }: { attemptId: string }) {
  const { data, isLoading, error } = useAttemptAnswers(attemptId)
  const [onlyWrong, setOnlyWrong] = useState(false)

  if (isLoading) return <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24 w-full" />)}</div>
  if (error || !data) return <Empty>{error instanceof Error ? error.message : "Could not load answers."}</Empty>

  const rows = onlyWrong ? data.answers.filter(a => !a.is_correct) : data.answers
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Stat label="Score" value={`${data.attempt.total_score}/${data.attempt.max_score}`} />
        <Stat label="Percentage" value={formatPercent(data.attempt.percentage)} className={scoreClass(data.attempt.percentage)} />
        <Stat label="Answered" value={`${data.totals.answered}/${data.totals.questions}`} />
        <Stat label="Time taken" value={formatDuration(data.attempt.time_taken_seconds)} />
      </div>

      <IntegrityBadge integrity={data.attempt.integrity} />
      {data.attempt.pass_mark ? (
        <p className="text-xs text-slate-500">Scored against a {data.attempt.pass_mark}% pass mark (the department's mark when it was submitted).</p>
      ) : null}

      <div className="flex flex-wrap gap-2">
        {data.skills.map(s => (
          <span key={s.skill_id ?? s.skill_name} className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-600">
            {s.skill_name}: <strong className={scoreClass(s.percentage)}>{s.correct}/{s.total}</strong>
          </span>
        ))}
      </div>

      <label className="flex items-center gap-2 text-sm text-slate-600">
        <input type="checkbox" checked={onlyWrong} onChange={e => setOnlyWrong(e.target.checked)} />
        Only show incorrect answers
      </label>

      <ol className="space-y-3">
        {rows.map(q => (
          <li key={q.number} className={`rounded-lg border p-4 ${q.is_correct ? "border-emerald-200 bg-emerald-50/30" : "border-rose-200 bg-rose-50/30"}`}>
            <div className="flex items-start justify-between gap-3">
              <div className="text-xs font-semibold text-slate-500">
                Q{q.number} · {q.skill_name ?? "No skill"}{q.time_seconds ? ` · ${q.time_seconds}s limit` : ""}
                {q.time_spent_seconds != null ? ` · took ${q.time_spent_seconds}s` : ""}
                {q.late ? <span className="ml-1 text-rose-700">· over time, not scored</span> : null}
              </div>
              {q.is_correct ? (
                <span className="flex items-center gap-1 text-xs font-semibold text-emerald-700"><CheckCircle2 className="w-4 h-4" /> Correct</span>
              ) : (
                <span className="flex items-center gap-1 text-xs font-semibold text-rose-700"><XCircle className="w-4 h-4" /> {q.answered ? "Incorrect" : "Not answered"}</span>
              )}
            </div>
            {q.scenario && q.scenario.trim() !== q.question_text?.trim() && (
              <p className="mt-2 text-sm text-slate-600 italic whitespace-pre-line">{q.scenario}</p>
            )}
            <p className="mt-2 text-sm font-medium text-slate-900 whitespace-pre-line">{q.question_text}</p>
            <ul className="mt-3 space-y-1.5">
              {q.options.map(o => {
                const chosen = o.option_id === q.selected_option_id
                const correct = o.option_id === q.correct_option_id
                return (
                  <li
                    key={o.option_id}
                    className={`rounded-md border px-3 py-1.5 text-sm flex items-center justify-between gap-2 ${
                      correct ? "border-emerald-300 bg-emerald-50 text-emerald-900" : chosen ? "border-rose-300 bg-rose-50 text-rose-900" : "border-slate-200 bg-white text-slate-600"
                    }`}
                  >
                    <span>{o.content}</span>
                    <span className="text-[11px] font-semibold uppercase whitespace-nowrap">
                      {chosen && correct ? "Their answer · correct" : chosen ? "Their answer" : correct ? "Correct answer" : ""}
                    </span>
                  </li>
                )
              })}
            </ul>
          </li>
        ))}
        {rows.length === 0 && <Empty>No incorrect answers.</Empty>}
      </ol>
    </div>
  )
}

/** Spec 3: integrity signals as a flag for the admin to weigh, never an automatic fail. */
function IntegrityBadge({ integrity, compact = false }: { integrity?: IntegrityFlag | null; compact?: boolean }) {
  if (!integrity) return compact ? <span className="text-slate-400">—</span> : null
  if (!integrity.recorded) {
    return compact
      ? <span className="text-xs text-slate-400" title="Submitted before tab tracking existed">Not recorded</span>
      : <p className="text-xs text-slate-500">Tab switches weren't recorded for this attempt (submitted before tracking).</p>
  }
  const summary = `${integrity.tab_switches} tab switch${integrity.tab_switches === 1 ? "" : "es"}`
  if (compact) {
    return integrity.flagged ? (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800" title={integrity.reasons.join("; ")}>
        <AlertTriangle className="w-3 h-3" aria-hidden /> {summary}
      </span>
    ) : (
      <span className="text-xs text-emerald-700">{summary}</span>
    )
  }
  return (
    <div
      role="note"
      className={`rounded-lg border p-3 text-sm ${integrity.flagged ? "border-amber-200 bg-amber-50 text-amber-900" : "border-emerald-200 bg-emerald-50 text-emerald-900"}`}
    >
      <p className="font-semibold flex items-center gap-1.5">
        {integrity.flagged ? <AlertTriangle className="w-4 h-4" aria-hidden /> : <CheckCircle2 className="w-4 h-4" aria-hidden />}
        Integrity: {summary}, {integrity.blur_count} window blur{integrity.blur_count === 1 ? "" : "s"}, {integrity.paste_attempts} paste{integrity.paste_attempts === 1 ? "" : "s"}
      </p>
      {integrity.flagged ? (
        <ul className="mt-1 list-disc pl-5 text-xs">
          {integrity.reasons.map(r => <li key={r}>{r}</li>)}
          <li>This is a flag to consider, not an automatic fail.</li>
        </ul>
      ) : (
        <p className="mt-1 text-xs">Stayed on the assessment tab throughout.</p>
      )}
    </div>
  )
}

/** What the candidate told us about themselves (spec 4). Older accounts may have none of it. */
function ProfileFacts({ candidate }: { candidate: DrawerCandidate }) {
  const linkedin = safeLinkedIn(candidate.linkedin_url)
  const facts: [string, string | null][] = [
    ["Location", candidate.location || null],
    ["Experience", formatExperience(candidate.years_experience)],
    ["Education", candidate.highest_education ? EDUCATION_LABEL[candidate.highest_education] ?? candidate.highest_education : null],
    ["Available", candidate.availability ? AVAILABILITY_LABEL[candidate.availability] ?? candidate.availability : null],
    ["Expected pay", candidate.expected_salary != null ? `${formatNaira(candidate.expected_salary)}/month` : null],
  ]
  const missing = facts.every(([, v]) => !v) && !linkedin
  return (
    <section>
      <SectionTitle icon={<UserRound className="w-4 h-4" />}>Profile</SectionTitle>
      {missing ? (
        <p className="text-sm text-slate-400">The candidate hasn't added profile details yet.</p>
      ) : (
        <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-3 text-sm">
          {facts.map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="text-xs text-slate-500">{label}</dt>
              <dd className={value ? "font-medium text-slate-800 truncate" : "text-slate-400"} title={value ?? undefined}>{value ?? "—"}</dd>
            </div>
          ))}
          <div className="min-w-0">
            <dt className="text-xs text-slate-500">LinkedIn</dt>
            <dd>
              {linkedin ? (
                <a href={linkedin} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 font-medium text-blue-600 hover:underline">
                  <Linkedin className="w-3.5 h-3.5" /> Profile
                </a>
              ) : (
                <span className="text-slate-400">—</span>
              )}
            </dd>
          </div>
        </dl>
      )}
    </section>
  )
}

function ApplicationCard({ application, candidate }: { application: CandidateApplication; candidate: DrawerCandidate }) {
  const { canManageHiring } = useAdminPermissions()
  const addNote = useAddApplicationNote()
  const [text, setText] = useState("")

  const submitNote = async () => {
    if (!text.trim()) return
    try {
      await addNote.mutateAsync({ applicationId: application._id, text: text.trim() })
      setText("")
      toast.success("Note added")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to add note")
    }
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-4">
      <div className="space-y-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h5 className="font-semibold text-slate-900">{application.job?.job_title ?? "Deleted job"}</h5>
            <StatusBadge status={application.status} />
            {application.source === "invited" && (
              <span className="inline-flex items-center gap-1 rounded-md border border-violet-200 bg-violet-50 px-1.5 py-0.5 text-[11px] font-medium text-violet-700">
                <Mail className="w-3 h-3" /> Invited
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            {application.job?.department_name ?? "—"} · Applied {formatDate(application.createdAt)}
          </p>
        </div>
        {/* Own full-width row, so the optional note box has room. */}
        <StatusControl
          applicationId={application._id}
          status={application.status}
          candidate={candidate}
          jobTitle={application.job?.job_title}
          compact
        />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <SectionTitle icon={<Clock className="w-3.5 h-3.5" />}>Status history</SectionTitle>
          {application.status_history.length === 0 ? (
            <p className="text-xs text-slate-400">Applied {formatDate(application.createdAt)} (before history was recorded)</p>
          ) : (
            <ol className="space-y-2 border-l border-slate-200 pl-3">
              {[...application.status_history].reverse().map((h, i) => (
                <li key={i} className="text-xs">
                  <div className="font-medium text-slate-800">{STATUS_LABEL[h.status] ?? h.status}</div>
                  <div className="text-slate-500">{formatDate(h.at, true)} · {h.by_admin?.full_name ?? "Candidate"}</div>
                  {h.note && <div className="text-slate-600 mt-0.5">“{h.note}”</div>}
                </li>
              ))}
            </ol>
          )}
        </div>

        <div>
          <SectionTitle icon={<MessageSquare className="w-3.5 h-3.5" />}>Notes</SectionTitle>
          {canManageHiring && (<>
          <div className="flex gap-2">
            <textarea
              className="min-h-16 flex-1 rounded-md border border-slate-200 p-2 text-sm"
              placeholder="Add a private note for other admins…"
              maxLength={2000}
              value={text}
              onChange={e => setText(e.target.value)}
            />
          </div>
          <div className="mt-1.5 flex justify-end">
            <Button size="sm" variant="outline" disabled={!text.trim() || addNote.isPending} onClick={submitNote}>
              Add note
            </Button>
          </div>
          </>)}
          {!canManageHiring && application.notes.length === 0 && <p className="text-xs text-slate-400">No notes yet.</p>}
          <ul className="mt-2 space-y-2">
            {application.notes.map(n => (
              <li key={n._id} className="rounded-md bg-slate-50 p-2 text-xs">
                <p className="text-slate-800 whitespace-pre-line">{n.text}</p>
                <p className="text-slate-400 mt-1">{n.by_admin?.full_name ?? "Candidate"} · {formatDate(n.at, true)}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  )
}
