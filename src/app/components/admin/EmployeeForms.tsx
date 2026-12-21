import { useState } from "react";
import { toast } from "react-toastify";
import { useAddToRecord } from "../../hooks/useHiring";
import { useSkills } from "../../hooks/useSettings";
import type { Employee, Entry, Ground, LeavingWay } from "../../interface/hiring.interface";
import { toDay } from "../../lib/dateRange";
import { formatDate } from "../../lib/format";
import { GROUND } from "../../lib/hiring";
import { Dropdown } from "../brand/Dropdown";
import { Checkbox } from "../ui/checkbox";
import { Input } from "../ui/input";
import { Textarea } from "../ui/textarea";
import { Field, FormDialog, RatingFields } from "./Form";
import { missingExamples, readRatings, type DraftRatings } from "./ratings";

const today = () => toDay(new Date());
/** A day in the job: not before it began, and not still to come. */
const dayProblem = (on: string, e: Employee) => !on ? "Choose the day." : on > today() ? "This day has not come yet." : on < e.started_on.slice(0, 10) ? `They started on ${formatDate(e.started_on)}. Choose a later day.` : undefined;

const DayField = ({ label, id, value, onChange, problem, from }: { label: string; id: string; value: string; onChange: (v: string) => void; problem?: string; from: string }) => (
  <Field label={label} id={id} problem={problem}><Input id={id} type="date" className="sm:max-w-56" min={from.slice(0, 10)} max={today()} value={value} aria-invalid={!!problem} onChange={(e) => onChange(e.target.value)} /></Field>
);
const failed = (e: Error) => { toast.error(e.message || "This was not saved. Try again."); };

export const ReviewForm = ({ employee: e, onClose }: { employee: Employee; onClose: () => void }) => {
  const [on, setOn] = useState(today);
  const [ratings, setRatings] = useState<DraftRatings>({});
  const [summary, setSummary] = useState("");
  const [tried, setTried] = useState(false);
  const { data: skills } = useSkills();
  const add = useAddToRecord(e._id);
  const missing = missingExamples(ratings);
  const none = !Object.keys(ratings).length;
  const day = dayProblem(on, e);
  const save = () => {
    setTried(true);
    if (none || day || Object.keys(missing).length) return false;
    add.mutate({ to: "reviews", body: { on, ratings: readRatings(ratings), summary: summary.trim() } }, { onSuccess: () => { toast.success("Rating added to the record."); onClose(); }, onError: failed });
  };
  const scores = new Map(e.test.flatMap((t) => (t.percentage == null ? [] : [[t.trait.toLowerCase(), Math.round(t.percentage)] as const])));
  return (
    <FormDialog title="Rate their character." lead={`${e.candidate.full_name}, ${e.job_title}`} yes="Add to the record" busy={add.isPending} dirty={!none || !!summary} onSubmit={save} onClose={onClose}>
      <p className="text-foreground-secondary">Rate only what you or their manager saw at work, from 1 to 5. Leave the rest.</p>
      {tried && none && <p role="alert" className="text-destructive">Rate at least one trait.</p>}
      <RatingFields traits={(skills ?? []).filter((k) => k.is_active !== false).map((k) => k.skill_name)} draft={ratings} onChange={setRatings} problems={tried ? missing : {}} scores={scores} />
      <Field label="In a sentence" id="rv-summary" hint="You can leave this empty."><Textarea id="rv-summary" rows={2} value={summary} aria-describedby="rv-summary-note" onChange={(x) => setSummary(x.target.value)} /></Field>
      <DayField label="Date of the rating" id="rv-on" value={on} onChange={setOn} problem={tried ? day : undefined} from={e.started_on} />
    </FormDialog>
  );
};

export const PromotionForm = ({ employee: e, onClose }: { employee: Employee; onClose: () => void }) => {
  const [d, set] = useState({ on: today(), to: "", reason: "" });
  const [tried, setTried] = useState(false);
  const add = useAddToRecord(e._id);
  const need = { on: dayProblem(d.on, e), to: !d.to.trim() ? "Write the new job." : d.to.trim().toLowerCase() === e.job_title.toLowerCase() ? "This is the job they have now." : undefined, reason: d.reason.trim() ? undefined : "Write what earned it." };
  const problems = tried ? need : {} as Partial<typeof need>;
  const save = () => {
    setTried(true);
    if (need.on || need.to || need.reason) return false;
    add.mutate({ to: "promotions", body: { on: d.on, to: d.to.trim(), reason: d.reason.trim() } }, { onSuccess: () => { toast.success("Promotion added to the record."); onClose(); }, onError: failed });
  };
  return (
    <FormDialog title="Record a promotion." lead={`${e.candidate.full_name}, now ${e.job_title}`} yes="Add to the record" busy={add.isPending} dirty={!!(d.to || d.reason)} onSubmit={save} onClose={onClose}>
      <Field label="New job" id="pr-to" problem={problems.to}><Input id="pr-to" value={d.to} aria-invalid={!!problems.to} onChange={(x) => set({ ...d, to: x.target.value })} /></Field>
      <Field label="What earned it" id="pr-why" problem={problems.reason}><Textarea id="pr-why" rows={3} value={d.reason} aria-invalid={!!problems.reason} onChange={(x) => set({ ...d, reason: x.target.value })} /></Field>
      <DayField label="From" id="pr-on" value={d.on} onChange={(on) => set({ ...d, on })} problem={problems.on} from={e.started_on} />
    </FormDialog>
  );
};

export const LeavingForm = ({ employee: e, superAdmin, onClose }: { employee: Employee; superAdmin: boolean; onClose: () => void }) => {
  const [d, setDraft] = useState({ on: today(), note: "", what: "", decided: "", account: "", none: false });
  const [way, setWay] = useState<LeavingWay>();
  const [ground, setGround] = useState<Ground>();
  const [tried, setTried] = useState(false);
  const set = (change: Partial<typeof d>) => setDraft((x) => ({ ...x, ...change }));
  const add = useAddToRecord(e._id);
  const out = way === "dismissed";
  const need = {
    way: way ? undefined : "Choose how they left.",
    on: dayProblem(d.on, e),
    ground: out && !ground ? "Choose the reason." : undefined,
    what: out && !d.what.trim() ? "Write what happened, with dates if you have them." : undefined,
    decided: out && !d.decided.trim() ? "Write who decided." : undefined,
    account: out && !d.none && !d.account.trim() ? "Write what they said, or tick that they gave no account." : undefined,
  };
  const problems = tried ? need : {} as Partial<typeof need>;
  const save = () => {
    setTried(true);
    if (!way || Object.values(need).some(Boolean)) return false;
    add.mutate({ to: "leaving", body: { on: d.on, way, ...(out ? { dismissal: { ground: ground!, what_happened: d.what.trim(), decided_by: d.decided.trim(), own_account: d.none ? null : d.account.trim() } } : { note: d.note.trim() }) } },
      { onSuccess: () => { toast.success("Added to the record."); onClose(); }, onError: failed });
  };
  return (
    <FormDialog title="Record that they left." lead={`${e.candidate.full_name}, ${e.job_title}`} yes="Add to the record" busy={add.isPending} dirty={!!(way || d.note || d.what || d.account || d.decided)} onSubmit={save} onClose={onClose}>
      <Field label="How they left" id="lv-way" problem={problems.way} hint={superAdmin ? undefined : "A dismissal is recorded by a super admin."}>
        <Dropdown id="lv-way" placeholder="Choose how they left" value={way} onChange={setWay} options={[
          { value: "resigned", label: "They resigned" }, { value: "contract_ended", label: "The contract ended" },
          ...(superAdmin ? [{ value: "dismissed" as const, label: "They were dismissed", hint: "Only super admins can read this" }] : []),
        ]} />
      </Field>
      <DayField label="Last day" id="lv-on" value={d.on} onChange={(on) => set({ on })} problem={problems.on} from={e.started_on} />
      {way && !out && <Field label="Note" id="lv-note" hint="You can leave this empty."><Textarea id="lv-note" rows={3} value={d.note} aria-describedby="lv-note-note" onChange={(x) => set({ note: x.target.value })} /></Field>}
      {out && (
        <>
          <p className="rounded-control bg-accent px-4 py-3">Write only what is known and can be shown. This cannot be edited later, only corrected beside it.</p>
          <Field label="Reason" id="lv-ground" problem={problems.ground}><Dropdown id="lv-ground" placeholder="Choose the reason" value={ground} onChange={setGround} options={(Object.keys(GROUND) as Ground[]).map((v) => ({ value: v, label: GROUND[v] }))} /></Field>
          <Field label="What happened" id="lv-what" problem={problems.what}><Textarea id="lv-what" rows={4} value={d.what} aria-invalid={!!problems.what} onChange={(x) => set({ what: x.target.value })} /></Field>
          <Field label="Who decided" id="lv-decided" problem={problems.decided}><Input id="lv-decided" value={d.decided} aria-invalid={!!problems.decided} onChange={(x) => set({ decided: x.target.value })} /></Field>
          <Field label="The employee's own account" id="lv-account" problem={problems.account}><Textarea id="lv-account" rows={3} disabled={d.none} value={d.none ? "" : d.account} aria-invalid={!!problems.account} onChange={(x) => set({ account: x.target.value })} /></Field>
          <label className="flex items-center gap-3 min-h-11 cursor-pointer"><Checkbox checked={d.none} onCheckedChange={(v) => set({ none: v === true })} /><span>They were asked and gave no account</span></label>
        </>
      )}
    </FormDialog>
  );
};

export const CorrectionForm = ({ employee: e, entry, onClose }: { employee: Employee; entry: Entry; onClose: () => void }) => {
  const [text, setText] = useState("");
  const [tried, setTried] = useState(false);
  const add = useAddToRecord(e._id);
  const problem = tried && !text.trim() ? "Write what is wrong and what is right." : undefined;
  const save = () => {
    setTried(true);
    if (!text.trim()) return false;
    add.mutate({ to: `entries/${entry._id}/corrections`, body: { text: text.trim() } }, { onSuccess: () => { toast.success("Correction added."); onClose(); }, onError: failed });
  };
  return (
    <FormDialog title="Add a correction." lead={`Entry of ${formatDate(entry.on)}`} yes="Add the correction" busy={add.isPending} dirty={!!text} onSubmit={save} onClose={onClose}>
      <Field label="What is wrong, and what is right" id="cr-text" problem={problem} hint="The entry stays as it was. This is shown under it, with your name."><Textarea id="cr-text" rows={4} value={text} aria-invalid={!!problem} aria-describedby="cr-text-note" onChange={(x) => setText(x.target.value)} /></Field>
    </FormDialog>
  );
};
