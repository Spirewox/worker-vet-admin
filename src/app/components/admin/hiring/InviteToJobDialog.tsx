import { useEffect, useMemo, useState } from "react"
import { ArrowLeft, Briefcase, Info } from "lucide-react"
import { Button } from "../../ui/button"
import { Skeleton } from "../../ui/skeleton"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "../../ui/dialog"
import { MAX_INVITES, useInviteEligibility } from "../../../hooks/useInvitations"
import { InviteComposer } from "./InviteDialog"
import type { InviteRecipient } from "./InviteDialog"

/**
 * "Invite to job…" from the candidate table or drawer: choose an open job (each shows how many of the
 * selected candidates can be invited), see why the others are skipped, then compose the invite.
 */
export function InviteToJobDialog({
  open,
  onClose,
  candidates,
}: {
  open: boolean
  onClose: () => void
  candidates: InviteRecipient[]
}) {
  const ids = useMemo(() => candidates.slice(0, MAX_INVITES).map(c => c._id), [candidates])
  const { data, isLoading, error } = useInviteEligibility(ids, open)
  const [jobId, setJobId] = useState<string | null>(null)
  const [composing, setComposing] = useState(false)

  useEffect(() => {
    if (open) { setJobId(null); setComposing(false) }
  }, [open])

  const nameOf = (id: string) => candidates.find(c => c._id === id)?.full_name ?? data?.candidates.find(c => c._id === id)?.full_name ?? "Unknown"
  const job = data?.jobs.find(j => j.job_id === jobId) ?? null
  const usable = data?.jobs.filter(j => j.eligible.length > 0) ?? []
  const unusable = data?.jobs.filter(j => j.eligible.length === 0) ?? []

  return (
    <Dialog open={open} onOpenChange={o => { if (!o) onClose() }}>
      <DialogContent className="sm:max-w-xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Invite to a job</DialogTitle>
          <DialogDescription>
            {candidates.length === 1 ? candidates[0].full_name : `${candidates.length} candidates`} · only people who passed the job's department assessment, haven't applied and have no pending invite can be invited.
          </DialogDescription>
        </DialogHeader>

        {candidates.length > MAX_INVITES && (
          <p className="rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-800">Only the first {MAX_INVITES} selected candidates are included per invite.</p>
        )}

        {composing && job ? (
          <div className="space-y-3">
            <button type="button" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-900" onClick={() => setComposing(false)}>
              <ArrowLeft className="w-4 h-4" /> Choose another job
            </button>
            <InviteComposer
              job={{ _id: job.job_id, job_title: job.job_title, department_name: job.department_name }}
              recipients={job.eligible.map(e => ({ _id: e.candidate_id, full_name: nameOf(e.candidate_id) }))}
              onCancel={onClose}
            />
          </div>
        ) : isLoading ? (
          <div className="space-y-2">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-14 w-full" />)}</div>
        ) : error ? (
          <p className="text-sm text-rose-600">{error instanceof Error ? error.message : "Could not check eligibility"}</p>
        ) : !data?.jobs.length ? (
          <p className="py-6 text-center text-sm text-slate-500">There are no open jobs to invite to.</p>
        ) : (
          <div className="space-y-3">
            {usable.length === 0 && (
              <p className="flex gap-2 rounded-md bg-slate-50 px-3 py-2 text-sm text-slate-600">
                <Info className="w-4 h-4 mt-0.5 shrink-0" /> None of the selected candidates can be invited to any open job right now.
              </p>
            )}
            <ul className="space-y-2" role="radiogroup" aria-label="Job">
              {[...usable, ...unusable].map(j => {
                const disabled = j.eligible.length === 0
                const active = jobId === j.job_id
                return (
                  <li key={j.job_id}>
                    <button
                      type="button"
                      role="radio"
                      aria-checked={active}
                      disabled={disabled}
                      onClick={() => setJobId(j.job_id)}
                      className={`w-full rounded-lg border p-3 text-left transition-colors ${
                        active ? "border-indigo-400 bg-indigo-50/60 ring-1 ring-indigo-200" : "border-slate-200 hover:border-slate-300"
                      } ${disabled ? "opacity-50 cursor-not-allowed" : ""}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex min-w-0 items-center gap-2 font-medium text-slate-900">
                          <Briefcase className="w-4 h-4 shrink-0 text-slate-400" />
                          <span className="truncate">{j.job_title}</span>
                        </span>
                        <span className={`shrink-0 text-xs font-semibold ${disabled ? "text-slate-400" : "text-emerald-700"}`}>
                          {j.eligible.length} of {ids.length} eligible
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 ml-6">{j.department_name ?? "—"}</div>
                    </button>
                    {/* Spec 3: also say why when nobody can be invited (e.g. below the job's minimum score). */}
                    {(active || disabled) && j.skipped.length > 0 && (
                      <ul className="mt-1 ml-3 space-y-0.5 border-l border-slate-200 pl-3 text-xs text-slate-500">
                        {j.skipped.map(s => (
                          <li key={s.candidate_id}><span className="font-medium text-slate-700">{nameOf(s.candidate_id)}</span> will be skipped: {s.reason_message}</li>
                        ))}
                      </ul>
                    )}
                  </li>
                )
              })}
            </ul>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={onClose}>Cancel</Button>
              <Button disabled={!job || job.eligible.length === 0} onClick={() => setComposing(true)}>
                Continue{job ? ` with ${job.eligible.length}` : ""}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
