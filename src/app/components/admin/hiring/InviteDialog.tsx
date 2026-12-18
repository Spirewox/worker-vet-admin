import { useEffect, useState } from "react"
import { CalendarCheck, CheckCircle2, Eye, MailWarning, Send, UserPlus, XCircle } from "lucide-react"
import { toast } from "react-toastify"
import { Button } from "../../ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "../../ui/dialog"
import { useSendInvitations } from "../../../hooks/useInvitations"
import type { InvitationType, InviteRes } from "../../../hooks/useInvitations"

export interface InviteJob {
  _id: string
  job_title: string
  department_name: string | null
}

export interface InviteRecipient {
  _id: string
  full_name: string | null
}

const TYPES: { value: InvitationType; label: string; hint: string; icon: React.ReactNode }[] = [
  {
    value: "apply",
    label: "Invite to apply",
    hint: "A friendly nudge. Accepting submits an application at Applied.",
    icon: <UserPlus className="w-4 h-4" />,
  },
  {
    value: "interview",
    label: "Invite to interview",
    hint: "For strong fits. Accepting puts them straight into Interview and asks for their availability.",
    icon: <CalendarCheck className="w-4 h-4" />,
  },
]

/**
 * Pick the invite type, add an optional note, preview the email and send. Shows a per-candidate
 * result afterwards (invited / skipped with reason / email failed). Nobody enters the pipeline
 * until they accept.
 */
export function InviteComposer({
  job,
  recipients,
  defaultType = "apply",
  onDone,
  onCancel,
}: {
  job: InviteJob
  recipients: InviteRecipient[]
  defaultType?: InvitationType
  onDone?: (res: InviteRes) => void
  onCancel?: () => void
}) {
  const send = useSendInvitations()
  const [type, setType] = useState<InvitationType>(defaultType)
  const [message, setMessage] = useState("")
  const [preview, setPreview] = useState(false)
  const [result, setResult] = useState<InviteRes | null>(null)

  const submit = async () => {
    try {
      const res = await send.mutateAsync({ jobId: job._id, candidate_ids: recipients.map(r => r._id), type, message: message.trim() })
      setResult(res)
      const { invited, email_failed, skipped } = res.counts
      const parts = [
        invited && `${invited} invited`,
        email_failed && `${email_failed} invited but the email failed`,
        skipped && `${skipped} skipped`,
      ].filter(Boolean)
      if (invited + email_failed > 0) toast.success(parts.join(" · "))
      else toast.warn(parts.join(" · ") || "Nobody was invited")
      onDone?.(res)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to send invitations")
    }
  }

  if (result) return <InviteResults result={result} onClose={onCancel} />

  const firstName = recipients[0]?.full_name ?? "there"
  const department = job.department_name ?? "the department"

  return (
    <div className="space-y-4">
      <div className="text-sm text-slate-600">
        <strong className="text-slate-900">{recipients.length}</strong> candidate{recipients.length === 1 ? "" : "s"} for{" "}
        <strong className="text-slate-900">{job.job_title}</strong>
        {recipients.length <= 6 && (
          <span className="block text-xs text-slate-500 mt-0.5 truncate">{recipients.map(r => r.full_name ?? "Unknown").join(", ")}</span>
        )}
      </div>

      <fieldset className="grid gap-2 sm:grid-cols-2">
        <legend className="sr-only">Invite type</legend>
        {TYPES.map(t => (
          <label
            key={t.value}
            className={`flex cursor-pointer gap-3 rounded-lg border p-3 text-sm transition-colors ${
              type === t.value ? "border-indigo-400 bg-indigo-50/60 ring-1 ring-indigo-200" : "border-slate-200 hover:border-slate-300"
            }`}
          >
            <input type="radio" name="invite-type" className="mt-1" checked={type === t.value} onChange={() => setType(t.value)} />
            <span>
              <span className="flex items-center gap-1.5 font-semibold text-slate-900">{t.icon} {t.label}</span>
              <span className="block text-xs text-slate-500 mt-0.5">{t.hint}</span>
            </span>
          </label>
        ))}
      </fieldset>

      <label className="block text-sm">
        <span className="font-medium text-slate-700">Message to the candidate <span className="font-normal text-slate-400">(optional)</span></span>
        <textarea
          className="mt-1 min-h-20 w-full rounded-md border border-slate-200 p-2 text-sm"
          placeholder="e.g. Your scores stood out. We'd love to talk about this role."
          maxLength={1000}
          value={message}
          onChange={e => setMessage(e.target.value)}
        />
        <span className="block text-right text-[11px] text-slate-400">{message.length}/1000 · plain text</span>
      </label>

      <div>
        <button type="button" className="inline-flex items-center gap-1.5 text-sm font-medium text-indigo-700 hover:underline" onClick={() => setPreview(p => !p)} aria-expanded={preview}>
          <Eye className="w-4 h-4" /> {preview ? "Hide email preview" : "Preview the email"}
        </button>
        {preview && (
          <div className="mt-2 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700 space-y-2">
            <p className="text-xs text-slate-500">
              Subject: <strong className="text-slate-700">{type === "interview" ? `Interview invitation: ${job.job_title}` : `You're invited to apply: ${job.job_title}`}</strong>
            </p>
            <p>Hi {firstName},</p>
            <p>
              You passed the <strong>{department}</strong> assessment on Worker-Vet, and the hiring team thinks you{" "}
              {type === "interview"
                ? "are a strong fit for this role. They'd like to invite you straight to an interview."
                : "might be a good fit for this role. They'd like to invite you to apply."}
            </p>
            <p className="rounded border-l-4 border-indigo-300 bg-white px-3 py-2"><strong>{job.job_title}</strong><br />{department}</p>
            {message.trim() && (
              <div>
                <p className="font-semibold text-xs">A note from the hiring team:</p>
                <p className="whitespace-pre-line rounded border border-slate-200 bg-white px-3 py-2">{message.trim()}</p>
              </div>
            )}
            <p className="text-xs text-slate-500">Open for 14 days. Accepting {type === "interview" ? "moves them to Interview and asks for their availability" : "submits their application"}; they can also decline.</p>
            <p><span className="inline-block rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white">{type === "interview" ? "Respond to the invitation" : "View the invitation"}</span></p>
          </div>
        )}
      </div>

      <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-1">
        {onCancel && <Button variant="ghost" onClick={onCancel}>Cancel</Button>}
        <Button className="bg-indigo-600 hover:bg-indigo-700 text-white" disabled={send.isPending || recipients.length === 0} onClick={submit}>
          <Send className="w-4 h-4 mr-1.5" />
          {send.isPending ? "Sending…" : `${type === "interview" ? "Invite to interview" : "Invite to apply"} (${recipients.length})`}
        </Button>
      </div>
    </div>
  )
}

function InviteResults({ result, onClose }: { result: InviteRes; onClose?: () => void }) {
  return (
    <div className="space-y-3">
      <ul className="max-h-72 overflow-y-auto divide-y divide-slate-100 rounded-lg border border-slate-200">
        {result.results.map(r => (
          <li key={r.candidate_id} className="flex items-start gap-2 px-3 py-2 text-sm">
            {r.outcome === "invited" ? (
              <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-emerald-600" />
            ) : r.outcome === "email_failed" ? (
              <MailWarning className="w-4 h-4 mt-0.5 shrink-0 text-amber-600" />
            ) : (
              <XCircle className="w-4 h-4 mt-0.5 shrink-0 text-slate-400" />
            )}
            <div className="min-w-0">
              <div className="font-medium text-slate-900 truncate">{r.full_name ?? "Unknown candidate"}</div>
              <div className="text-xs text-slate-500">
                {r.outcome === "invited"
                  ? "Invited · email sent"
                  : r.outcome === "email_failed"
                    ? `Invited, but the email failed (${r.email_error ?? "unknown error"}). Resend it from the Invited list.`
                    : `Skipped: ${r.reason_message ?? r.reason}`}
              </div>
            </div>
          </li>
        ))}
      </ul>
      {onClose && (
        <div className="flex justify-end">
          <Button onClick={onClose}>Done</Button>
        </div>
      )}
    </div>
  )
}

/** Modal around `InviteComposer` for a known job and recipients (e.g. from the Recommended tab). */
export function InviteDialog({
  open,
  onClose,
  job,
  recipients,
  defaultType,
  onDone,
}: {
  open: boolean
  onClose: () => void
  job: InviteJob
  recipients: InviteRecipient[]
  defaultType?: InvitationType
  onDone?: (res: InviteRes) => void
}) {
  // Fresh form every time it opens.
  const [key, setKey] = useState(0)
  useEffect(() => { if (open) setKey(k => k + 1) }, [open])
  return (
    <Dialog open={open} onOpenChange={o => { if (!o) onClose() }}>
      <DialogContent className="sm:max-w-xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Invite candidates</DialogTitle>
          <DialogDescription>They get an email and an in-app invite. No one joins the pipeline until they accept.</DialogDescription>
        </DialogHeader>
        <InviteComposer key={key} job={job} recipients={recipients} defaultType={defaultType} onDone={onDone} onCancel={onClose} />
      </DialogContent>
    </Dialog>
  )
}
