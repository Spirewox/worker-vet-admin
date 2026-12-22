import { useState } from "react";
import { toast } from "react-toastify";
import { MAX_INVITES, useInviteEligibility, useSendInvitations, type InvitationType, type InviteRes } from "../../../hooks/useInvitations";
import { Dropdown } from "../../brand/Dropdown";
import { LoadingBlock } from "../../brand/Loader";
import { Badge } from "../../ui/badge";
import { Button } from "../../ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "../../ui/dialog";
import { Textarea } from "../../ui/textarea";
import { Choice, Field, FormDialog } from "../Form";

export interface InviteJob { _id: string; job_title: string; department_name?: string | null }
export interface Invitee { _id: string; full_name: string }
const people = (n: number) => `${n} candidate${n === 1 ? "" : "s"}`;

/**
 * Asks people who passed the job's test to apply, or to come to interview. Nobody joins the
 * job until they accept. Without a job, it first finds which open jobs each person fits.
 */
export const InviteForm = ({ to, job: given, type: first = "apply", onClose, onSent }: {
  to: Invitee[]; job?: InviteJob; type?: InvitationType; onClose: () => void; onSent?: (sent: InviteRes) => void;
}) => {
  const [type, setType] = useState(first);
  const [message, setMessage] = useState("");
  const [jobId, setJobId] = useState("");
  const [tried, setTried] = useState(false);
  const [sent, setSent] = useState<InviteRes | null>(null);
  const send = useSendInvitations();
  const asked = to.slice(0, MAX_INVITES);
  const { data: fits, isLoading, error } = useInviteEligibility(asked.map((p) => p._id), !given && !sent);

  const nameOf = (id: string) => to.find((p) => p._id === id)?.full_name ?? "This candidate";
  const chosen = fits?.jobs.find((j) => j.job_id === jobId);
  const job = given ?? (chosen && { _id: chosen.job_id, job_title: chosen.job_title, department_name: chosen.department_name });
  const goes = given ? asked.map((p) => p._id) : chosen?.eligible.map((e) => e.candidate_id) ?? [];
  const problem = given ? undefined : !job ? "Choose a job." : !goes.length ? "Nobody here can be invited to this job. Choose another." : undefined;

  if (sent) return <Sent sent={sent} onClose={onClose} />;
  const save = () => {
    setTried(true);
    if (problem || !job) return false;
    send.mutate({ jobId: job._id, candidate_ids: goes, type, message: message.trim() }, {
      onSuccess: (r) => { setSent(r); onSent?.(r); },
      onError: (e) => { toast.error(e.message || "The invitations were not sent. Try again."); },
    });
  };
  const jobs = [...(fits?.jobs ?? [])].sort((a, b) => b.eligible.length - a.eligible.length);

  return (
    <FormDialog title="Invite to a job." lead={`${asked.length === 1 ? asked[0].full_name : people(asked.length)}${given ? `, for ${given.job_title}` : ""}`}
      yes={goes.length > 1 ? `Send ${goes.length} invitations` : "Send the invitation"} busy={send.isPending} dirty={!!message || !!jobId} onSubmit={save} onClose={onClose}
      aside={(
        <div className="space-y-3 lg:sticky lg:top-0">
          <p className="wv-label">What the email says</p>
          <div className="rounded-card bg-card shadow-resting p-5 space-y-3">
            {!job ? <p className="text-muted-foreground">Choose a job to see the message.</p> : (
              <>
                <p className="font-semibold break-words">{type === "interview" ? `Interview invitation: ${job.job_title}` : `You're invited to apply: ${job.job_title}`}</p>
                <p className="text-foreground-secondary">That they passed {job.department_name ? `the ${job.department_name}` : "the job's"} test, and that the hiring team {type === "interview" ? "invites them straight to an interview" : "invites them to apply"}.</p>
                {message.trim() && <p className="whitespace-pre-line break-words border-t border-border pt-3">{message.trim()}</p>}
                <p className="text-sm text-muted-foreground border-t border-border pt-3">A button to answer. The invitation is open for 14 days.</p>
              </>
            )}
          </div>
          <p className="text-sm text-muted-foreground">{type === "interview" ? "When they accept, they move to Interview and say when they are free. Then you set the day and time." : "When they accept, their application is sent in."}</p>
        </div>
      )}>
      {to.length > MAX_INVITES && <p role="status" className="rounded-control bg-accent px-4 py-3">You can invite {MAX_INVITES} at a time. The first {MAX_INVITES} are included.</p>}
      {!given && (isLoading ? <LoadingBlock className="h-20 rounded-control" label="Finding jobs that fit" />
        : error ? <p role="alert" className="text-destructive">The jobs did not load. {error.message}</p>
        : !jobs.length ? <p role="status" className="rounded-control bg-accent px-4 py-3">There are no open jobs to invite to.</p> : (
          <div className="space-y-3">
            <Field label="Job" id="nv-job" problem={tried ? problem : undefined}>
              <Dropdown id="nv-job" placeholder="Choose a job" value={jobId} onChange={setJobId} options={jobs.map((j) => ({
                value: j.job_id, label: j.job_title, hint: asked.length === 1 ? (j.eligible.length ? "Can be invited" : j.skipped[0]?.reason_message) : `${j.eligible.length} of ${asked.length} can be invited`,
              }))} />
            </Field>
            {!!chosen?.skipped.length && (
              <div className="rounded-control bg-accent px-4 py-3 space-y-1">
                <p className="font-semibold">Not invited to this job</p>
                <ul className="text-sm text-foreground-secondary space-y-1">{chosen.skipped.map((s) => <li key={s.candidate_id}>{nameOf(s.candidate_id)}: {s.reason_message}</li>)}</ul>
              </div>
            )}
          </div>
        ))}
      <Choice label="What to invite them to" value={type} onChange={setType} options={[{ value: "apply", label: "To apply" }, { value: "interview", label: "To interview" }]} />
      <Field label="Your message" id="nv-message" hint="You can leave this empty.">
        <Textarea id="nv-message" rows={4} maxLength={1000} placeholder="Your scores stood out. We would like to talk about this job." value={message} aria-describedby="nv-message-note" onChange={(e) => setMessage(e.target.value)} />
      </Field>
    </FormDialog>
  );
};

const Sent = ({ sent, onClose }: { sent: InviteRes; onClose: () => void }) => {
  const went = sent.counts.invited + sent.counts.email_failed;
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-xl max-h-[90dvh] overflow-y-auto rounded-card bg-card gap-5">
        <div className="pr-8">
          <DialogTitle className="font-display font-extrabold text-h4 tracking-display">{went ? "Invited." : "Nobody was invited."}</DialogTitle>
          <DialogDescription className="mt-1">{went ? `${people(went)}. You can follow the answers in the job, under Invited.` : "The reasons are below."}</DialogDescription>
        </div>
        <ul className="divide-y divide-border border-y border-border">
          {sent.results.map((r) => (
            <li key={r.candidate_id} className="py-3 flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="font-semibold">{r.full_name ?? "This candidate"}</p>
                {r.outcome !== "invited" && <p className="text-sm text-foreground-secondary">{r.outcome === "email_failed" ? `The email did not go. ${r.email_error ?? ""} Send it again under Invited.` : r.reason_message ?? r.reason}</p>}
              </div>
              <Badge variant={r.outcome === "invited" ? "success" : r.outcome === "email_failed" ? "warning" : "outline"}>{r.outcome === "invited" ? "Invited" : r.outcome === "email_failed" ? "Email failed" : "Not invited"}</Badge>
            </li>
          ))}
        </ul>
        <Button onClick={onClose} className="sm:justify-self-end">Done</Button>
      </DialogContent>
    </Dialog>
  );
};
