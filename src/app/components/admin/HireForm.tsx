import { useState } from "react";
import { toast } from "react-toastify";
import { useCandidates } from "../../hooks/useCandidates";
import { useEmployees, useHire } from "../../hooks/useHiring";
import type { Employee, JobRef, Person } from "../../interface/hiring.interface";
import { toDay } from "../../lib/dateRange";
import { formatDate } from "../../lib/format";
import { Input } from "../ui/input";
import { Field, FormDialog, PersonPicker } from "./Form";

/** Puts a candidate on record as hired. */
export const HireForm = ({ candidate: given, job, interview, onClose, onSaved }: {
  candidate?: Person; job?: JobRef | null; interview?: string; onClose: () => void; onSaved: (e: Employee) => void;
}) => {
  const [first] = useState(() => ({ who: given?._id ?? "", title: job?.job_title ?? "", employer: job?.employer_name ?? "", start: toDay(new Date()) }));
  const [d, setDraft] = useState(first);
  const [tried, setTried] = useState(false);
  const set = (change: Partial<typeof first>) => setDraft((x) => ({ ...x, ...change }));
  const { data: found } = useCandidates({ enabled: !given, search: "", page: 1, limit: 100 });
  const { data: before } = useEmployees({ candidate: d.who }, !!d.who);
  const hire = useHire();

  const need = { who: d.who ? undefined : "Choose who was hired.", title: d.title.trim() ? undefined : "Write the job they were hired for.", start: d.start ? undefined : "Choose the day they start." };
  const problems = tried ? need : {} as Partial<typeof need>;
  const working = before?.find((e) => !e.ended_on);
  const left = before?.find((e) => e.ended_on);
  const save = () => {
    setTried(true);
    if (need.who || need.title || need.start) return false;
    hire.mutate({ candidate: d.who, interview, job: job?._id, job_title: d.title.trim(), employer_name: d.employer.trim(), started_on: d.start }, {
      onSuccess: onSaved, onError: (e) => { toast.error(e.message || "The hire was not saved. Try again."); },
    });
  };
  return (
    <FormDialog title="Record a hire." lead={given?.full_name} yes="Save the hire" busy={hire.isPending} dirty={JSON.stringify(d) !== JSON.stringify(first)} onSubmit={save} onClose={onClose}>
      {!given && <Field label="Candidate" id="hr-who" problem={problems.who}><PersonPicker id="hr-who" people={found?.data ?? []} value={d.who} onChange={(who) => set({ who })} /></Field>}
      {(working ?? left) && (
        <p role="status" className="rounded-control bg-accent px-4 py-3">
          {working ? `Already on record as ${working.job_title}${working.employer_name ? ` at ${working.employer_name}` : ""}. Saving adds a second job.` : `Has an employment record: ${left!.job_title}, until ${formatDate(left!.ended_on)}.`}
        </p>
      )}
      <Field label="Job" id="hr-title" problem={problems.title}><Input id="hr-title" value={d.title} aria-invalid={!!problems.title} onChange={(e) => set({ title: e.target.value })} /></Field>
      <div className="grid gap-6 sm:grid-cols-2">
        <Field label="Employer" id="hr-employer"><Input id="hr-employer" value={d.employer} onChange={(e) => set({ employer: e.target.value })} /></Field>
        <Field label="First day" id="hr-start" problem={problems.start}><Input id="hr-start" type="date" value={d.start} aria-invalid={!!problems.start} onChange={(e) => set({ start: e.target.value })} /></Field>
      </div>
      <p className="text-sm text-muted-foreground">Their test scores are kept with the record as they stand today.</p>
    </FormDialog>
  );
};
