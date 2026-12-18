import { useState } from "react"
import { toast } from "react-toastify"
import { CalendarCheck, MailWarning, RotateCw, Send, Undo2, UserPlus } from "lucide-react"
import { Button } from "../../ui/button"
import { Skeleton } from "../../ui/skeleton"
import {
  INVITE_STATUS_CLASS,
  INVITE_STATUS_LABEL,
  useInvitations,
  useResendInvitation,
  useRevokeInvitation,
} from "../../../hooks/useInvitations"
import type { AdminInvitation, InvitationStatus } from "../../../hooks/useInvitations"
import { useAdminPermissions } from "../../../lib/adminLevel"
import { PageControls } from "./PageControls"
import { formatDate } from "./pipeline"

export function InviteStatusBadge({ status }: { status: InvitationStatus }) {
  return (
    <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${INVITE_STATUS_CLASS[status]}`}>
      {INVITE_STATUS_LABEL[status]}
    </span>
  )
}

export function InviteTypeLabel({ type }: { type: AdminInvitation["type"] }) {
  return type === "interview" ? (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-indigo-700"><CalendarCheck className="w-3.5 h-3.5" /> Interview invite</span>
  ) : (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700"><UserPlus className="w-3.5 h-3.5" /> Apply invite</span>
  )
}

const STATUSES: InvitationStatus[] = ["pending", "accepted", "declined", "expired", "revoked"]

/**
 * Invite tracking for one job (`jobId`, shows candidates) or one candidate (`candidateId`, shows
 * jobs): status filter with counts, revoke and resend for pending invites (recruiters and owners).
 */
export function InviteStatusList({ jobId, candidateId, compact }: { jobId?: string; candidateId?: string; compact?: boolean }) {
  const [status, setStatus] = useState<InvitationStatus | "">("")
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(compact ? 50 : 20)
  const { data, isLoading, error, isFetching } = useInvitations({ job: jobId, candidate: candidateId, status: status || undefined, page, limit })
  const summary = data?.summary

  if (isLoading) return <div className="space-y-2 py-2">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-16 w-full" />)}</div>
  if (error) return <p className="py-6 text-center text-sm text-rose-600">{error instanceof Error ? error.message : "Failed to load invitations"}</p>
  if (!data || !summary?.total) {
    return (
      <p className="py-8 text-center text-sm text-slate-400 border border-dashed border-slate-200 rounded-lg">
        {jobId ? "No one has been invited to this job yet. Use the Recommended tab to invite candidates who passed." : "No invitations sent to this candidate yet."}
      </p>
    )
  }

  return (
    <div className={`space-y-3 transition-opacity ${isFetching ? "opacity-80" : ""}`}>
      {!compact && (
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by invite status">
          <Pill label="All" count={summary.total} active={status === ""} onClick={() => { setStatus(""); setPage(1) }} />
          {STATUSES.map(s => (
            <Pill key={s} label={INVITE_STATUS_LABEL[s]} count={summary.by_status[s]} active={status === s} onClick={() => { setStatus(status === s ? "" : s); setPage(1) }} />
          ))}
        </div>
      )}
      {data.data.length === 0 ? (
        <p className="py-6 text-center text-sm text-slate-400">No {status ? INVITE_STATUS_LABEL[status as InvitationStatus].toLowerCase() : ""} invitations.</p>
      ) : (
        <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white">
          {data.data.map(inv => <InviteRow key={inv._id} invitation={inv} showJob={!jobId} />)}
        </ul>
      )}
      {!compact && data.meta.totalPages > 1 && (
        <PageControls page={page} totalPages={data.meta.totalPages} total={data.meta.total} limit={limit} onPage={setPage} onLimit={l => { setLimit(l); setPage(1) }} noun="invitations" />
      )}
    </div>
  )
}

function InviteRow({ invitation: inv, showJob }: { invitation: AdminInvitation; showJob: boolean }) {
  const { canManageHiring } = useAdminPermissions()
  const revoke = useRevokeInvitation()
  const resend = useResendInvitation()
  const [confirmRevoke, setConfirmRevoke] = useState(false)
  const who = showJob ? inv.job?.job_title ?? "Deleted job" : inv.candidate?.full_name ?? "Deleted candidate"

  const doRevoke = async () => {
    try {
      await revoke.mutateAsync(inv._id)
      toast.success(`Invitation revoked: ${who}`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to revoke")
    } finally {
      setConfirmRevoke(false)
    }
  }

  const doResend = async () => {
    try {
      const res = await resend.mutateAsync(inv._id)
      if (res.email_error) toast.warn(`Email failed again: ${res.email_error}`)
      else toast.success(`Invitation email re-sent: ${who}`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to resend")
    }
  }

  return (
    <li className="px-3 py-3 text-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium text-slate-900 truncate">{who}</span>
            <InviteStatusBadge status={inv.status} />
            <InviteTypeLabel type={inv.type} />
          </div>
          <div className="mt-0.5 text-xs text-slate-500">
            {!showJob && inv.candidate?.email && <>{inv.candidate.email} · </>}
            Sent {formatDate(inv.createdAt)} by {inv.invited_by?.full_name ?? "an admin"}
            {inv.status === "pending" && <> · expires {formatDate(inv.expires_at)}</>}
            {inv.responded_at && inv.status !== "pending" && <> · {inv.status === "revoked" ? "revoked" : "answered"} {formatDate(inv.responded_at)}</>}
            {inv.resend_count > 0 && <> · resent {inv.resend_count}×</>}
          </div>
          {inv.message && <p className="mt-1 text-xs text-slate-600 whitespace-pre-line">“{inv.message}”</p>}
          {inv.decline_reason && <p className="mt-1 text-xs text-rose-700">Declined: “{inv.decline_reason}”</p>}
          {inv.email_error && inv.status === "pending" && (
            <p className="mt-1 inline-flex items-center gap-1 text-xs text-amber-700"><MailWarning className="w-3.5 h-3.5" /> {inv.email_error}</p>
          )}
          {inv.status === "pending" && !inv.email_error && !inv.email_sent_at && (
            <p className="mt-1 text-xs text-slate-400">Email not sent yet</p>
          )}
        </div>
        {canManageHiring && inv.status === "pending" && (
          <div className="flex flex-wrap items-center gap-1.5">
            {confirmRevoke ? (
              <>
                <span className="text-xs text-slate-600">Revoke this invite?</span>
                <Button size="sm" variant="destructive" disabled={revoke.isPending} onClick={doRevoke}>Revoke</Button>
                <Button size="sm" variant="ghost" onClick={() => setConfirmRevoke(false)}>Keep</Button>
              </>
            ) : (
              <>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!inv.can_resend || resend.isPending}
                  title={inv.can_resend ? "Email the invitation again" : "Can resend 10 minutes after the last email"}
                  onClick={doResend}
                >
                  {inv.email_error ? <RotateCw className="w-3.5 h-3.5 mr-1" /> : <Send className="w-3.5 h-3.5 mr-1" />} Resend
                </Button>
                <Button size="sm" variant="ghost" className="text-rose-700 hover:text-rose-800" onClick={() => setConfirmRevoke(true)}>
                  <Undo2 className="w-3.5 h-3.5 mr-1" /> Revoke
                </Button>
              </>
            )}
          </div>
        )}
      </div>
    </li>
  )
}

function Pill({ label, count, active, onClick }: { label: string; count?: number; active?: boolean; onClick: () => void }) {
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
      <span className={`min-w-5 rounded-full px-1.5 text-xs font-semibold tabular-nums ${active ? "bg-indigo-100" : "bg-slate-100"}`}>{count ?? "…"}</span>
    </button>
  )
}
