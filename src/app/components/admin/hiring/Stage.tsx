import { useState } from "react";
import { toast } from "react-toastify";
import { useUpdateApplicationStatus, type PipelineStatus } from "../../../hooks/useCandidates";
import type { JobRef, Person } from "../../../interface/hiring.interface";
import { useAdminPermissions } from "../../../lib/adminLevel";
import { isOn } from "../../../lib/features";
import { MOVES, STAGE } from "../../../lib/pipeline";
import { Dropdown } from "../../brand/Dropdown";
import { Badge } from "../../ui/badge";
import { Checkbox } from "../../ui/checkbox";
import { Textarea } from "../../ui/textarea";
import { Field, FormDialog } from "../Form";
import { HiringFlow, type HiringStep } from "../HiringFlow";

export const StageBadge = ({ status }: { status?: PipelineStatus | null }) =>
  !status ? <span className="text-muted-foreground">Not applied</span>
    : <Badge variant={status === "hired" ? "success" : status === "rejected" ? "destructive" : "outline"}>{STAGE[status]}</Badge>;

// The step after a move exists only once its backend does.
const NEXT: Partial<Record<PipelineStatus, string>> = {
  ...(isOn("interviews") ? { interview: "Then set the day and time" } : {}),
  ...(isOn("employees") ? { hired: "Then open their employee record" } : {}),
};

/** The stage of one application. It offers only the moves that are allowed; a viewer sees the stage alone. */
export const StagePicker = ({ status, name, onMove }: { status: PipelineStatus; name: string; onMove: (to: PipelineStatus) => void }) => {
  const { canManageHiring } = useAdminPermissions();
  if (!canManageHiring) return <StageBadge status={status} />;
  return (
    <Dropdown className="w-44!" label={`Stage for ${name}`} value={status} onChange={(to) => { if (to !== status) onMove(to); }}
      options={[status, ...MOVES[status]].map((v) => ({ value: v, label: STAGE[v], hint: v === status ? "Now" : NEXT[v] }))} />
  );
};

export interface Move { application: string; to: PipelineStatus; candidate: Person; job?: JobRef | null }

/** Moves an application, then goes on to what the new stage needs: a day for the interview, or the employee record. */
export const StageFlow = ({ move: m, onClose }: { move: Move; onClose: () => void }) => {
  const update = useUpdateApplicationStatus();
  const [note, setNote] = useState("");
  // With interviews scheduled here, the email waits for the next step, which sends the day and time:
  // one email is easier to follow than two. Without them, this email is the invitation.
  const scheduled = isOn("interviews");
  const [email, setEmail] = useState(!scheduled);
  const [next, setNext] = useState<HiringStep | null>(null);
  if (next) return <HiringFlow start={next} onClose={onClose} />;

  const invites = m.to === "interview";
  const save = () => {
    update.mutate({ applicationId: m.application, status: m.to, note: note.trim() || undefined, notify: (invites && email) || undefined }, {
      onSuccess: (saved) => {
        if (invites && email && saved.email && !saved.email.sent) toast.warn(`${m.candidate.full_name} is moved, but the email was not sent. ${saved.email.error ?? ""}`.trim());
        else toast.success(`${m.candidate.full_name} is moved to ${STAGE[m.to]}.${invites && email ? " The email is sent." : ""}`);
        if (invites && scheduled) setNext({ step: "invite", candidate: m.candidate, job: m.job });
        else if (m.to === "hired" && isOn("employees")) setNext({ step: "hire", candidate: m.candidate, job: m.job });
        else onClose();
      },
      onError: (e) => { toast.error(e.message || "The stage was not changed. Try again."); },
    });
  };
  return (
    <FormDialog title={`Move to ${STAGE[m.to]}.`} lead={[m.candidate.full_name, m.job?.job_title].filter(Boolean).join(", ")} yes={`Move to ${STAGE[m.to]}`} busy={update.isPending} dirty={!!note} onSubmit={save} onClose={onClose}>
      <Field label="Note" id="st-note" hint="Kept in the history, for your team. You can leave this empty.">
        <Textarea id="st-note" rows={3} maxLength={1000} value={note} aria-describedby="st-note-note" onChange={(e) => setNote(e.target.value)} />
      </Field>
      {invites && (
        <label className="flex items-center gap-3 min-h-11 cursor-pointer">
          <Checkbox checked={email} onCheckedChange={(v) => setEmail(v === true)} /><span>{scheduled ? "Email them now, before the day is set" : "Email them the invitation to interview"}</span>
        </label>
      )}
      {NEXT[m.to] && <p className="text-sm text-muted-foreground">{invites ? "Next, you set the day and time, and they get an email with both." : "Next, you open their employee record."}</p>}
    </FormDialog>
  );
};
