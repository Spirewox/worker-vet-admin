import { useState } from "react";
import { toast } from "react-toastify";
import { INVITE_STATUS_LABEL, useInvitations, useResendInvitation, useRevokeInvitation, type AdminInvitation, type InvitationStatus } from "../../../hooks/useInvitations";
import { useAdminPermissions } from "../../../lib/adminLevel";
import { formatDate } from "../../../lib/format";
import { useConfirm } from "../../brand/Confirm";
import { EmptyState } from "../../brand/EmptyState";
import { FilterChips } from "../../brand/FilterPanel";
import { LoadingTable } from "../../brand/Loader";
import { Badge } from "../../ui/badge";
import { Button } from "../../ui/button";
import { PageControls } from "./PageControls";

const STATUSES: InvitationStatus[] = ["pending", "accepted", "declined", "expired", "revoked"];
const MARK = { pending: "warning", accepted: "success", declined: "destructive", expired: "outline", revoked: "outline" } as const;
export const InviteBadge = ({ status }: { status: InvitationStatus }) => <Badge variant={MARK[status]}>{INVITE_STATUS_LABEL[status]}</Badge>;

/** The invitations to one job, or to one candidate, and what came of each. */
export const InviteList = ({ job, candidate }: { job?: string; candidate?: string }) => {
  const [status, setStatus] = useState<InvitationStatus | "">("");
  const [page, setPage] = useState(1);
  const { data, isLoading, error, refetch } = useInvitations({ job, candidate, status: status || undefined, page, limit: 20 });
  if (isLoading) return <LoadingTable rows={2} label="Loading invitations" />;
  if (error) return <EmptyState title="The invitations did not load." action={<Button variant="outline" onClick={() => refetch()}>Try again</Button>}>{error.message}</EmptyState>;
  if (!data?.summary.total) return candidate ? <p className="text-foreground-secondary">No invitations yet.</p>
    : <EmptyState title="Nobody has been invited yet.">Recommended lists the people who passed this job's test and have not applied.</EmptyState>;
  return (
    <div className="space-y-4">
      {job && <div><FilterChips label="Answer" value={status} onChange={(s) => { setStatus(s); setPage(1); }} options={[{ value: "", label: `All (${data.summary.total})` }, ...STATUSES.map((s) => ({ value: s, label: `${INVITE_STATUS_LABEL[s]} (${data.summary.by_status[s] ?? 0})` }))]} /></div>}
      {!data.data.length ? <p className="text-foreground-secondary">None with this answer.</p>
        : <ul className="divide-y divide-border border-y border-border">{data.data.map((i) => <Row key={i._id} invitation={i} byJob={!!job} />)}</ul>}
      {data.meta.totalPages > 1 && <PageControls page={page} totalPages={data.meta.totalPages} total={data.meta.total} limit={data.meta.limit} noun="invitations" onPage={setPage} />}
    </div>
  );
};

const Row = ({ invitation: i, byJob }: { invitation: AdminInvitation; byJob: boolean }) => {
  const { canManageHiring } = useAdminPermissions();
  const confirm = useConfirm();
  const revoke = useRevokeInvitation();
  const resend = useResendInvitation();
  const about = byJob ? i.candidate?.full_name ?? "A deleted candidate" : i.job?.job_title ?? "A deleted job";
  const takeBack = async () => {
    if (!(await confirm({ title: "Withdraw this invitation?", body: `${i.candidate?.full_name ?? "The candidate"} can no longer accept it. You can send another later.`, yes: "Withdraw it" }))) return;
    revoke.mutate(i._id, { onSuccess: () => { toast.success("Invitation withdrawn."); }, onError: (e) => { toast.error(e.message || "The invitation was not withdrawn. Try again."); } });
  };
  const again = () => resend.mutate(i._id, {
    onSuccess: (r) => { if (r.email_error) toast.warn(`The email did not go. ${r.email_error}`); else toast.success("The email is sent again."); },
    onError: (e) => { toast.error(e.message || "The email was not sent. Try again."); },
  });
  return (
    <li className="py-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1"><p className="font-semibold">{about}</p><InviteBadge status={i.status} /></div>
        <p className="text-sm text-muted-foreground">
          Invited {i.type === "interview" ? "to interview" : "to apply"} on {formatDate(i.createdAt)} by {i.invited_by?.full_name ?? "an admin"}
          {i.status === "pending" ? `, open until ${formatDate(i.expires_at)}` : i.responded_at ? `, ${i.status === "revoked" ? "withdrawn" : "answered"} ${formatDate(i.responded_at)}` : ""}
          {i.resend_count > 0 && `, emailed ${i.resend_count + 1} times`}
        </p>
        {i.message && <p className="text-sm text-foreground-secondary whitespace-pre-line break-words">{i.message}</p>}
        {i.decline_reason && <p className="text-sm text-foreground-secondary break-words">Their reason: {i.decline_reason}</p>}
        {i.status === "pending" && i.email_error && <p className="text-sm text-destructive">The email did not go. {i.email_error}</p>}
      </div>
      {canManageHiring && i.status === "pending" && (
        <div className="flex shrink-0 gap-2">
          <Button size="sm" variant="outline" disabled={!i.can_resend || resend.isPending} title={i.can_resend ? undefined : "You can send it again ten minutes after the last email"} onClick={again}>Send again</Button>
          <Button size="sm" variant="ghost" disabled={revoke.isPending} onClick={takeBack}>Withdraw</Button>
        </div>
      )}
    </li>
  );
};
