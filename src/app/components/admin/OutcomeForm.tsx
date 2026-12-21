import { useState } from "react";
import { toast } from "react-toastify";
import { useRecordOutcome } from "../../hooks/useHiring";
import { useSkills } from "../../hooks/useSettings";
import type { Decision, Interview } from "../../interface/hiring.interface";
import { dayOf } from "../../lib/hiring";
import { Dropdown } from "../brand/Dropdown";
import { Textarea } from "../ui/textarea";
import { Choice, Field, FormDialog, RatingFields } from "./Form";
import { missingExamples, readRatings, type DraftRatings } from "./ratings";

/** What came of an interview: how it went, what was seen, and what happens next. */
export const OutcomeForm = ({ interview: i, onClose, onSaved }: { interview: Interview; onClose: () => void; onSaved: (i: Interview) => void }) => {
  const [came, setCame] = useState<"yes" | "no">("yes");
  const [notes, setNotes] = useState(i.outcome?.notes ?? "");
  const [ratings, setRatings] = useState<DraftRatings>(() => Object.fromEntries((i.outcome?.ratings ?? []).map((r) => [r.trait, { rating: r.rating, example: r.example }])));
  const [decision, setDecision] = useState<Decision>();
  const [tried, setTried] = useState(false);
  const { data: skills } = useSkills();
  const record = useRecordOutcome();

  const missing = came === "yes" ? missingExamples(ratings) : {};
  const need = { notes: came === "yes" && !notes.trim() ? "Write a line or two on how it went." : undefined, decision: !decision ? "Choose what happens next." : undefined };
  const save = () => {
    setTried(true);
    if (!decision || need.notes || Object.keys(missing).length) return false;
    record.mutate({ id: i._id, came: came === "yes", decision, notes: notes.trim(), ratings: came === "yes" ? readRatings(ratings) : [] }, {
      onSuccess: (saved) => { toast.success("Interview recorded."); onSaved(saved); },
      onError: (e) => { toast.error(e.message || "The interview was not recorded. Try again."); },
    });
  };

  return (
    <FormDialog title="Record the interview." lead={`${i.candidate.full_name}, ${dayOf(i.starts_at)}`} yes="Save the record" busy={record.isPending} dirty={!!(notes !== (i.outcome?.notes ?? "") || Object.keys(ratings).length || decision)} onSubmit={save} onClose={onClose}>
      <Choice label="Did they come?" value={came} onChange={(v) => { setCame(v); if (v === "no" && decision === "hire") setDecision(undefined); }} options={[{ value: "yes", label: "They came" }, { value: "no", label: "They did not come" }]} />
      <Field label={came === "yes" ? "How it went" : "What happened"} id="oc-notes" problem={tried ? need.notes : undefined}><Textarea id="oc-notes" rows={4} value={notes} aria-invalid={tried && !!need.notes} onChange={(e) => setNotes(e.target.value)} /></Field>
      {came === "yes" && (
        <section className="space-y-3">
          <div><h3 className="font-semibold">Character in the interview</h3><p className="text-sm text-muted-foreground mt-1">Rate only what you saw, from 1 to 5.</p></div>
          <RatingFields traits={(skills ?? []).filter((k) => k.is_active !== false).map((k) => k.skill_name)} draft={ratings} onChange={setRatings} problems={tried ? missing : {}} />
        </section>
      )}
      <Field label="What happens next" id="oc-next" problem={tried ? need.decision : undefined}>
        <Dropdown id="oc-next" placeholder="Choose what happens next" value={decision} onChange={setDecision} options={[
          ...(came === "yes" ? [{ value: "hire" as const, label: "Hire them", hint: "Opens their employee record next" }] : []),
          { value: "second", label: came === "yes" ? "Second interview" : "Invite them again", hint: "Opens a new invitation next" },
          { value: "undecided", label: "Decide later" },
          { value: "reject", label: "Do not take on", hint: "The application is marked as not taken on" },
        ]} />
      </Field>
    </FormDialog>
  );
};
