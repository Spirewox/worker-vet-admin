import { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-toastify";
import { useAddApplicationNote, useCandidateApplications, type CandidateApplication } from "../../hooks/useCandidates";
import { useEmployees, useInterviews } from "../../hooks/useHiring";
import type { Person } from "../../interface/hiring.interface";
import { useAdminPermissions } from "../../lib/adminLevel";
import { formatDate, formatDateTime } from "../../lib/format";
import { STAGE } from "../../lib/pipeline";
import { LoadingBlock } from "../brand/Loader";
import { Button } from "../ui/button";
import { Textarea } from "../ui/textarea";
import { Field, FormDialog } from "./Form";
import { InviteList } from "./hiring/InviteList";
import { StageFlow, StagePicker, type Move } from "./hiring/Stage";
import { InterviewStanding } from "./InterviewRecord";
import { H } from "./RecordParts";

/** What came after the tests: applications, invitations, interviews, and jobs held. How a job ended is read in the employee record. */
export const CandidateHiring = ({ who }: { who: Person }) => {
  const { data: applications, isLoading, error } = useCandidateApplications(who._id);
  const { data: interviews } = useInterviews();
  const { data: jobs } = useEmployees({ candidate: who._id });
  const [move, setMove] = useState<Move | null>(null);
  const met = (interviews ?? []).filter((i) => i.candidate._id === who._id).sort((x, y) => y.starts_at.localeCompare(x.starts_at));
  if (isLoading) return <LoadingBlock className="h-72 rounded-card" label="Loading the applications" />;
  return (
    <div className="space-y-8">
      {!!jobs?.length && (
        <section className="space-y-3"><H>Employment.</H>
          <ul className="divide-y divide-border border-y border-border">{jobs.map((e) => (
            <li key={e._id} className="py-3 flex items-center justify-between gap-4">
              <div><p className="font-semibold">{[e.job_title, e.employer_name].filter(Boolean).join(" at ")}</p><p className="text-sm text-muted-foreground">{formatDate(e.started_on)} to {e.ended_on ? formatDate(e.ended_on) : "now"}</p></div>
              <Button asChild variant="outline" size="sm"><Link to={`/admin/employees/${e._id}`}>Open the record</Link></Button>
            </li>
          ))}</ul>
        </section>
      )}
      <section className="space-y-3"><H>Applications.</H>
        {error ? <p role="alert" className="text-destructive">The applications did not load. {error.message}</p>
          : !applications?.length ? <p className="text-foreground-secondary">No applications.</p>
          : <ul className="divide-y divide-border border-y border-border">{applications.map((a) => <Application key={a._id} of={a} who={who} onMove={(to) => setMove({ application: a._id, to, candidate: who, job: a.job })} />)}</ul>}
      </section>
      {!!met.length && (
        <section className="space-y-3"><H>Interviews.</H>
          <ul className="divide-y divide-border border-y border-border">{met.map((i) => (
            <li key={i._id} className="py-3 flex items-start justify-between gap-4">
              <div><p className="font-semibold">{i.job?.job_title ?? "No job in particular"}</p><p className="text-sm text-muted-foreground">{formatDateTime(i.starts_at)}, with {i.interviewer}</p>{i.outcome?.notes && <p className="text-sm text-foreground-secondary mt-1">{i.outcome.notes}</p>}</div>
              <InterviewStanding interview={i} />
            </li>
          ))}</ul>
        </section>
      )}
      <section className="space-y-3"><H>Invitations.</H><InviteList candidate={who._id} /></section>
      {move && <StageFlow move={move} onClose={() => setMove(null)} />}
    </div>
  );
};

const Application = ({ of: a, who, onMove }: { of: CandidateApplication; who: Person; onMove: (to: Move["to"]) => void }) => {
  const { canManageHiring } = useAdminPermissions();
  const [writing, setWriting] = useState(false);
  const told = [
    ...a.status_history.map((h, i) => ({ key: `s${i}`, at: h.at, by: h.by_admin?.full_name, what: STAGE[h.status] ?? h.status, note: h.note })),
    ...a.notes.map((n) => ({ key: n._id, at: n.at, by: n.by_admin?.full_name, what: "Note", note: n.text })),
  ].sort((x, y) => y.at.localeCompare(x.at));
  return (
    <li className="py-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-semibold">{a.job?.job_title ?? "A deleted job"}</p>
          <p className="text-sm text-muted-foreground">{[a.job?.department_name, `${a.source === "invited" ? "invited, applied" : "applied"} ${formatDate(a.createdAt)}`].filter(Boolean).join(", ")}</p>
        </div>
        <StagePicker status={a.status} name={`${who.full_name}, ${a.job?.job_title ?? "a deleted job"}`} onMove={onMove} />
      </div>
      {!!told.length && (
        <ol className="space-y-3 border-l border-border-strong pl-4">
          {told.map((t) => <li key={t.key}><p className="text-sm"><span className="font-semibold">{t.what}</span> <span className="text-muted-foreground">{formatDateTime(t.at)}{t.by && `, ${t.by}`}</span></p>{t.note && <p className="text-sm text-foreground-secondary whitespace-pre-line break-words mt-1">{t.note}</p>}</li>)}
        </ol>
      )}
      {canManageHiring && <Button variant="outline" size="sm" onClick={() => setWriting(true)}>Add a note</Button>}
      {writing && <NoteForm application={a._id} lead={[who.full_name, a.job?.job_title].filter(Boolean).join(", ")} onClose={() => setWriting(false)} />}
    </li>
  );
};

const NoteForm = ({ application, lead, onClose }: { application: string; lead: string; onClose: () => void }) => {
  const [text, setText] = useState("");
  const [tried, setTried] = useState(false);
  const add = useAddApplicationNote();
  const problem = tried && !text.trim() ? "Write the note first." : undefined;
  const save = () => {
    setTried(true);
    if (!text.trim()) return false;
    add.mutate({ applicationId: application, text: text.trim() }, {
      onSuccess: () => { toast.success("Note added."); onClose(); },
      onError: (e) => { toast.error(e.message || "The note was not added. Try again."); },
    });
  };
  return (
    <FormDialog title="Add a note." lead={lead} yes="Add the note" busy={add.isPending} dirty={!!text} onSubmit={save} onClose={onClose}>
      <Field label="Note" id="ap-note" hint="Only your team can read this." problem={problem}><Textarea id="ap-note" rows={4} maxLength={2000} value={text} aria-invalid={!!problem} aria-describedby="ap-note-note" onChange={(e) => setText(e.target.value)} /></Field>
    </FormDialog>
  );
};
