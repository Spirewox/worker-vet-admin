import { useState } from "react";
import { useAdminPermissions } from "../../lib/adminLevel";
import { toast } from "react-toastify";
import { useAddContact, useChangeInterview, useInterviews } from "../../hooks/useHiring";
import type { Interview, Reply, Way } from "../../interface/hiring.interface";
import { formatDate, formatDateTime } from "../../lib/format";
import { DECISION, REPLY, WAY, callUrl, dayOf, invitation, mapUrl, stageOf, timeOf, whatsAppUrl } from "../../lib/hiring";
import { ActionMenu } from "../brand/ActionMenu";
import { useConfirm } from "../brand/Confirm";
import { CopyField } from "../brand/CopyField";
import { Dropdown } from "../brand/Dropdown";
import { EmptyState } from "../brand/EmptyState";
import { Icon, X } from "../brand/icons";
import { Loader } from "../brand/Loader";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "../ui/dialog";
import { Input } from "../ui/input";
import { Field, RatingList } from "./Form";
import { PhoneForm } from "./PhoneForm";
import { isOn } from "../../lib/features";

const H = ({ children }: { children: React.ReactNode }) => <h3 className="font-display font-extrabold text-h4 tracking-display">{children}</h3>;

export const InterviewStanding = ({ interview: i }: { interview: Interview }) => {
  if (i.status === "cancelled") return <Badge variant="outline">Cancelled</Badge>;
  if (i.status === "missed") return <Badge variant="destructive">Did not come</Badge>;
  if (i.status === "done") return <Badge variant={i.outcome?.decision === "hire" ? "success" : "outline"}>{DECISION[i.outcome?.decision ?? "undecided"]}</Badge>;
  if (stageOf(i) === "waiting") return <Badge variant="warning">Outcome not recorded</Badge>;
  return <Badge variant={REPLY[i.reply].variant}>{REPLY[i.reply].label}</Badge>;
};

/** Calls or messages the candidate on the person's own phone or computer. With no number to use, it takes one. */
export const ReachButtons = ({ interview: i, onUse, size }: { interview: Interview; onUse?: (way: Way) => void; size?: "sm" }) => {
  const [adding, setAdding] = useState(false);
  const { canManageHiring } = useAdminPermissions();
  if (!canManageHiring) return null;
  const call = callUrl(i.candidate.phone);
  const chat = whatsAppUrl(i.candidate.phone, invitation(i).body);
  // The form stays in one place, so saving the number does not take it away before it has said so.
  return (
    <>
      {!call || !chat ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <p className="text-sm text-muted-foreground">{i.candidate.phone ? `${i.candidate.phone} is not complete, so it cannot be called from here.` : "No phone number on record."}</p>
          {isOn("candidatePhoneEdit") && <Button type="button" variant="outline" size={size} onClick={() => setAdding(true)} aria-label={`${i.candidate.phone ? "Correct the" : "Add a"} phone number for ${i.candidate.full_name}`}><Icon name="phone" className="w-4 h-4" /> {i.candidate.phone ? "Correct the number" : "Add a phone number"}</Button>}
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" size={size}><a href={call} onClick={() => onUse?.("call")} aria-label={`Call ${i.candidate.full_name}`}><Icon name="phone" className="w-4 h-4" /> Call</a></Button>
          <Button asChild variant="outline" size={size}><a href={chat} target="_blank" rel="noopener noreferrer" onClick={() => onUse?.("whatsapp")} aria-label={`Send ${i.candidate.full_name} the invitation on WhatsApp`}><Icon name="communication" className="w-4 h-4" /> WhatsApp</a></Button>
        </div>
      )}
      {adding && <PhoneForm of={i.candidate} onClose={() => setAdding(false)} />}
    </>
  );
};

/** One interview: when and where, whether they are coming, and what came of it. */
export const InterviewRecord = ({ id, onClose, onChange, onOutcome, onHire }: {
  id: string; onClose: () => void; onChange: (i: Interview) => void; onOutcome: (i: Interview) => void; onHire: (i: Interview) => void;
}) => {
  const { canManageHiring } = useAdminPermissions();
  const { data, isLoading, isFetching } = useInterviews();
  const i = data?.find((x) => x._id === id);
  const stage = i && stageOf(i);
  const open = i?.status === "scheduled";
  const undecided = i?.status !== "scheduled" && i?.outcome?.decision === "undecided";

  return (
    <Dialog open onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="sm:max-w-3xl max-h-[94dvh] p-0 gap-0 rounded-card bg-card overflow-hidden grid-rows-[auto_minmax(0,1fr)] [&>button:last-child]:hidden">
        <header className="flex items-start gap-4 border-b border-border px-6 py-5">
          <div className="min-w-0 flex-1">
            <DialogTitle className="font-display font-extrabold text-h4 tracking-display leading-tight">{i?.candidate.full_name ?? "Interview."}</DialogTitle>
            <DialogDescription className="mt-1">{i ? [i.round > 1 && `Interview ${i.round}`, i.job ? [i.job.job_title, i.job.employer_name].filter(Boolean).join(" at ") : "No job in particular"].filter(Boolean).join(", ") : "One interview on record"}</DialogDescription>
          </div>
          {i && <InterviewStanding interview={i} />}
          <DialogClose asChild><Button variant="ghost" size="icon" className="-mt-2" aria-label="Close"><X className="w-5 h-5" /></Button></DialogClose>
        </header>
        {!i ? (isLoading || isFetching ? <Loader label="Opening the interview" /> : <EmptyState title="This interview is not on record." />) : (
          <div className="min-h-0 overflow-y-auto p-6 space-y-8">
            <section className="space-y-4">
              <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
                {([["When", `${dayOf(i.starts_at)}, ${timeOf(i.starts_at)}`], ["Length", `${i.minutes} minutes`], ["Meeting", i.interviewer], ...(i.extra ? [["Also told", i.extra]] : []), ["Email", i.emailed_at ? `Sent ${formatDateTime(i.emailed_at)}` : "Not sent"]] as [string, string][])
                  .map(([k, v]) => <div key={k}><dt className="text-sm text-muted-foreground">{k}</dt><dd className="font-semibold mt-0.5 break-words">{v}</dd></div>)}
              </dl>
              {i.held === "address" && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-control bg-accent px-4 py-3">
                  <div className="min-w-0"><p className="text-sm text-muted-foreground">In person, at</p><p className="font-semibold whitespace-pre-line break-words">{i.place}</p></div>
                  <Button asChild variant="outline"><a href={mapUrl(i.place)} target="_blank" rel="noopener noreferrer"><Icon name="location" className="w-4 h-4" /> See it on the map</a></Button>
                </div>
              )}
              {i.held === "link" && (i.place ? <CopyField label="Interview link" url={i.place} /> : open && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-control bg-accent px-4 py-3">
                  <p><span className="font-semibold">No link yet.</span> The candidate was told that it will follow.</p>
                  {canManageHiring && <Button variant="outline" onClick={() => onChange(i)}><Icon name="link" className="w-4 h-4" /> Add the link</Button>}
                </div>
              ))}
              {canManageHiring && (open || undecided) && <Actions interview={i} stage={stage} onChange={onChange} onOutcome={onOutcome} />}
            </section>
            {i.outcome && (
              <section className="space-y-4 border-t border-border pt-6">
                <H>What came of it.</H>
                {i.outcome.notes && <p className="whitespace-pre-line break-words">{i.outcome.notes}</p>}
                {!!i.outcome.ratings.length && <RatingList ratings={i.outcome.ratings} />}
                <p className="text-sm text-muted-foreground">Recorded by {i.outcome.by}, {formatDate(i.outcome.at)}</p>
                {canManageHiring && i.outcome.decision === "hire" && <Button variant="outline" onClick={() => onHire(i)}>Record the hire</Button>}
              </section>
            )}
            <Contacts key={i._id} interview={i} open={canManageHiring && open && stage === "coming"} />
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

const Actions = ({ interview: i, stage, onChange, onOutcome }: { interview: Interview; stage?: string; onChange: (i: Interview) => void; onOutcome: (i: Interview) => void }) => {
  const confirm = useConfirm();
  const change = useChangeInterview();
  const cancel = async () => {
    if (!(await confirm({ title: "Cancel this interview?", body: `${i.candidate.full_name} is told by email. Call them too if it is soon.`, yes: "Cancel the interview", no: "Keep it" }))) return;
    change.mutate({ id: i._id, status: "cancelled", send_email: true, message: invitation(i, "cancelled") }, {
      onSuccess: () => { toast.success("Interview cancelled. The email is on its way."); }, onError: (e) => { toast.error(e.message || "The interview was not cancelled. Try again."); },
    });
  };
  const open = i.status === "scheduled";
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button variant={stage === "coming" ? "outline" : "default"} onClick={() => onOutcome(i)}>{open ? "Record the outcome" : "Decide what happens next"}</Button>
      {open && <Button variant="outline" onClick={() => onChange(i)}>Change the time or place</Button>}
      {open && <ActionMenu label="More for this interview" actions={[{ label: "Cancel the interview", icon: "stop", onSelect: cancel, disabled: change.isPending }]} />}
    </div>
  );
};

/** Who reached the candidate, how, and what they said. */
const Contacts = ({ interview: i, open }: { interview: Interview; open?: boolean }) => {
  const [way, setWay] = useState<Way>("call");
  const [reply, setReply] = useState<Reply>();
  const [note, setNote] = useState("");
  const add = useAddContact();
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reply) return;
    add.mutate({ id: i._id, way, reply, note: note.trim() }, {
      onSuccess: () => { toast.success("Answer recorded."); setReply(undefined); setNote(""); }, onError: (x) => { toast.error(x.message || "The answer was not recorded. Try again."); },
    });
  };
  if (!open && !i.contacts.length) return null;
  return (
    <section className="space-y-4 border-t border-border pt-6">
      <H>{open ? "Are they coming?" : "What they said."}</H>
      {open && <ReachButtons interview={i} onUse={setWay} />}
      {open && (
        <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
          <Field label="What they said" id="ct-reply"><Dropdown id="ct-reply" placeholder="Choose their answer" value={reply} onChange={setReply} options={(["coming", "other_time", "not_coming", "waiting"] as Reply[]).map((v) => ({ value: v, label: v === "waiting" ? "Could not reach them" : REPLY[v].label }))} /></Field>
          <Field label="Reached by" id="ct-way"><Dropdown id="ct-way" value={way} onChange={setWay} options={(["call", "whatsapp", "email"] as Way[]).map((v) => ({ value: v, label: WAY[v] }))} /></Field>
          <div className="sm:col-span-2"><Field label="Note" id="ct-note"><Input id="ct-note" placeholder="Free after 2 on Thursday" value={note} onChange={(e) => setNote(e.target.value)} /></Field></div>
          <div className="sm:col-span-2"><Button type="submit" variant="outline" disabled={!reply || add.isPending}>{add.isPending ? "Saving" : "Save their answer"}</Button></div>
        </form>
      )}
      {!!i.contacts.length && (
        <ul className="divide-y divide-border border-y border-border">
          {i.contacts.map((c) => (
            <li key={c._id} className="py-3">
              <p><span className="font-semibold">{c.reply ? (c.reply === "waiting" ? "Could not reach them" : REPLY[c.reply].label) : WAY[c.way]}</span>{c.note && <span className="text-foreground-secondary">. {c.note}</span>}</p>
              <p className="text-sm text-muted-foreground mt-0.5">{WAY[c.way]}, {c.by}, {formatDateTime(c.at)}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};
