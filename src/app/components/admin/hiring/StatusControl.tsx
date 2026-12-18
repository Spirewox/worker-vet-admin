import { useState } from "react"
import { toast } from "react-toastify"
import { Send } from "lucide-react"
import { Button } from "../../ui/button"
import { useUpdateApplicationStatus } from "../../../hooks/useCandidates"
import type { PipelineStatus } from "../../../hooks/useCandidates"
import { ALLOWED_TRANSITIONS, STATUS_CLASS, STATUS_LABEL } from "./pipeline"
import { useAdminPermissions } from "../../../lib/adminLevel"

export function StatusBadge({ status }: { status: PipelineStatus | null | undefined }) {
  if (!status) return <span className="text-xs text-slate-400">—</span>
  return (
    <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${STATUS_CLASS[status]}`}>
      {STATUS_LABEL[status]}
    </span>
  )
}

interface StatusControlProps {
  applicationId: string
  status: PipelineStatus
  candidate: { full_name: string; email: string }
  jobTitle?: string
  /** Show the "Invite to Interview" button (only when the move is allowed). */
  showInvite?: boolean
  compact?: boolean
}

/**
 * Pipeline status picker for one application. Only allowed moves are offered; the backend checks
 * again. "Invite to Interview" records the move to `interview` and the server emails the candidate
 * (spec 6; no more `mailto:` drafts).
 */
export function StatusControl(props: StatusControlProps) {
  // Viewers see the status but cannot move applicants.
  const { canManageHiring } = useAdminPermissions()
  if (!canManageHiring) return <StatusBadge status={props.status} />
  return <EditableStatusControl {...props} />
}

function EditableStatusControl({ applicationId, status, candidate, jobTitle, showInvite = true, compact }: StatusControlProps) {
  const update = useUpdateApplicationStatus()
  const [note, setNote] = useState("")
  const [pending, setPending] = useState<PipelineStatus | null>(null)
  const options = ALLOWED_TRANSITIONS[status]

  const apply = async (to: PipelineStatus, withNote?: string, notify = false) => {
    try {
      const res = await update.mutateAsync({ applicationId, status: to, note: withNote || undefined, notify: notify || undefined })
      if (notify && res.email && !res.email.sent) {
        toast.warn(`${candidate.full_name} moved to ${STATUS_LABEL[to]}, but the email failed: ${res.email.error ?? "unknown error"}`)
      } else {
        toast.success(notify ? `${candidate.full_name}: ${STATUS_LABEL[to]} · invitation emailed` : `${candidate.full_name}: ${STATUS_LABEL[to]}`)
      }
      setPending(null)
      setNote("")
      return true
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to update status")
      return false
    }
  }

  const invite = async () => {
    await apply("interview", jobTitle ? `Interview invite emailed for ${jobTitle}` : "Interview invite emailed", true)
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 flex-wrap">
        <select
          aria-label={`Change status for ${candidate.full_name}`}
          className={`rounded-md border border-slate-200 bg-white px-2 text-sm text-slate-700 disabled:opacity-50 ${compact ? "h-8" : "h-9"}`}
          value=""
          disabled={update.isPending}
          onChange={e => setPending(e.target.value as PipelineStatus)}
        >
          <option value="" disabled>
            {STATUS_LABEL[status]} → move to…
          </option>
          {options.map(s => (
            <option key={s} value={s}>{STATUS_LABEL[s]}</option>
          ))}
        </select>
        {showInvite && options.includes("interview") && (
          <Button
            size="sm"
            className="bg-indigo-600 hover:bg-indigo-700 text-white"
            disabled={update.isPending}
            onClick={invite}
          >
            <Send className="w-4 h-4 mr-1.5" /> Invite to Interview
          </Button>
        )}
      </div>
      {pending && (
        <div className="flex flex-wrap items-center gap-2 rounded-md border border-slate-200 bg-slate-50 p-2">
          <input
            autoFocus
            className="h-8 flex-1 min-w-40 rounded-md border border-slate-200 bg-white px-2 text-sm"
            placeholder={`Optional note for “${STATUS_LABEL[pending]}”`}
            value={note}
            maxLength={1000}
            onChange={e => setNote(e.target.value)}
            onKeyDown={e => { if (e.key === "Enter") apply(pending, note) }}
          />
          <Button size="sm" disabled={update.isPending} onClick={() => apply(pending, note)}>
            Move to {STATUS_LABEL[pending]}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => { setPending(null); setNote("") }}>
            Cancel
          </Button>
        </div>
      )}
    </div>
  )
}
