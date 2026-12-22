import { useState } from "react";
import { toast } from "react-toastify";
import { useAuth } from "../../context/AuthContext";
import { useCandidates } from "../../hooks/useCandidates";
import { useChangeInterview, useInterviews, useInvite } from "../../hooks/useHiring";
import { useJobs } from "../../hooks/useJobs";
import type { Interview, JobRef, Person } from "../../interface/hiring.interface";
import { toDay } from "../../lib/dateRange";
import { changeOf, dayOf, interviewLink, invitation, stageOf, timeOf } from "../../lib/hiring";
import { signInLink } from "../../lib/jobLink";
import { fullPhone } from "../../lib/phone";
import { Dropdown } from "../brand/Dropdown";
import { Checkbox } from "../ui/checkbox";
import { Input } from "../ui/input";
import { Textarea } from "../ui/textarea";
import { Choice, Field, FormDialog, PersonPicker } from "./Form";

const LENGTHS = [15, 30, 45, 60, 90];
type Problems = Partial<Record<"candidate" | "day" | "time" | "place" | "interviewer", string>>;

/** Invites a candidate, or changes an interview, beside the words they will be sent. */
export const InterviewForm = ({ candidate: given, job: givenJob, interview, onClose, onSaved }: {
  candidate?: Person; job?: JobRef | null;
  /** The interview to change. Without it, a new one is made. */
  interview?: Interview;
  onClose: () => void; onSaved: (i: Interview) => void;
}) => {
  const { user } = useAuth();
  const was = interview ? new Date(interview.starts_at) : null;
  const [first] = useState(() => ({
    candidate: (interview?.candidate ?? given)?._id ?? "",
    job: (interview?.job ?? givenJob)?._id ?? "",
    day: was ? toDay(was) : "", time: was ? timeOf(interview!.starts_at) : "",
    minutes: interview?.minutes ?? 30,
    held: interview?.held ?? "link" as Interview["held"],
    // Kept apart, so that trying the other choice loses nothing that was typed.
    link: interview?.held === "link" ? interview.place : "",
    address: interview?.held === "address" ? interview.place : "",
    interviewer: interview?.interviewer ?? user?.full_name ?? "",
    call: interview?.call_number ?? user?.phone ?? "",
    extra: interview?.extra ?? "",
  }));
  const [d, setDraft] = useState(first);
  const set = (change: Partial<typeof first>) => setDraft((x) => ({ ...x, ...change }));
  const [email, setEmail] = useState(true);
  /** When saving was last tried. A time already gone by then is refused. */
  const [tried, setTried] = useState<number>();

  const choose = !given && !interview;
  const { data: found } = useCandidates({ enabled: choose, search: "", page: 1, limit: 100 });
  const { data: jobs } = useJobs(!interview, { page: 1, limit: 100 });
  const { data: others } = useInterviews();
  const invite = useInvite();
  const change = useChangeInterview();
  const busy = invite.isPending || change.isPending;

  const who = interview?.candidate ?? given ?? found?.data.find((c) => c._id === d.candidate);
  const listed = jobs?.data.find((j) => j._id === d.job);
  const job = interview ? interview.job : listed ? { _id: d.job, job_title: listed.job_title, employer_name: listed.employer_name } : givenJob?._id === d.job ? givenJob : null;
  const starts = d.day && d.time ? new Date(`${d.day}T${d.time}`) : null;
  const moved = !was || starts?.getTime() !== was.getTime();
  const place = d.held === "link" ? interviewLink(d.link) ?? "" : d.address.trim();
  const already = who && !interview && others?.find((i) => i.candidate._id === who._id && stageOf(i) === "coming");

  const check = (now: number): Problems => {
    const p: Problems = {};
    if (!d.candidate) p.candidate = "Choose who to invite.";
    if (!d.day) p.day = "Choose a day.";
    if (!d.time) p.time = "Choose a time.";
    else if (starts && moved && starts.getTime() <= now) p[d.day < toDay(new Date()) ? "day" : "time"] = "This has already passed. Choose a later one.";
    if (d.held === "link" && d.link.trim() && !place) p.place = "This is not a web address. Copy the whole link from Google Meet, Zoom or the like.";
    if (d.held === "address" && !place) p.place = "Write the address they should come to.";
    if (!d.interviewer.trim()) p.interviewer = "Write who they will meet.";
    return p;
  };
  const problems = tried ? check(tried) : {};

  const about = interview && starts ? changeOf(interview, { starts_at: starts.toISOString(), held: d.held, place }) : "invite";
  const message = invitation({
    candidate: { full_name: who?.full_name ?? "", phone: who?.phone }, job, starts_at: (starts ?? new Date()).toISOString(), minutes: d.minutes, held: d.held, place,
    interviewer: d.interviewer.trim(), extra: d.extra, call_number: d.call.trim(), sign_in: signInLink,
  }, about);

  const save = () => {
    const now = Date.now();
    setTried(now);
    if (Object.keys(check(now)).length || !starts) return false;
    const body = { starts_at: starts.toISOString(), minutes: d.minutes, held: d.held, place, interviewer: d.interviewer.trim(), extra: d.extra.trim(), call_number: d.call.trim(), send_email: email && !!who?.email, message };
    const done = {
      onSuccess: (i: Interview) => { toast.success(body.send_email ? "Interview saved. The email is on its way." : "Interview saved. No email was sent."); onSaved(i); },
      onError: (e: Error) => { toast.error(e.message || "The interview was not saved. Try again."); },
    };
    if (interview) change.mutate({ id: interview._id, ...body }, done);
    else invite.mutate({ ...body, candidate: d.candidate, ...(d.job ? { job: d.job } : {}) }, done);
  };

  return (
    <FormDialog title={interview ? "Change the interview." : "Invite to interview."} lead={choose ? undefined : who?.full_name}
      yes={!email ? "Save the interview" : interview ? "Save and email them" : "Send the invitation"} busy={busy} dirty={JSON.stringify(d) !== JSON.stringify(first)} onSubmit={save} onClose={onClose}
      aside={(
        <div className="space-y-3 lg:sticky lg:top-0">
          <p className="wv-label">What they will be sent</p>
          <div className="rounded-card bg-card shadow-resting p-5">
            {who && starts ? <><p className="font-semibold break-words">{message.subject}</p><p className="mt-3 text-foreground-secondary whitespace-pre-line break-words">{message.body}</p></>
              : <p className="text-muted-foreground">Choose {who ? "the day and time" : "a candidate, a day and a time"} to see the message.</p>}
          </div>
          <p className="text-sm text-muted-foreground">{who && !fullPhone(who.phone) ? "There is no number to call them on, so the message asks for one." : "Once it is saved you can also call them, or send the same words on WhatsApp."}</p>
        </div>
      )}>
      {choose && <Field label="Candidate" id="iv-who" problem={problems.candidate}><PersonPicker id="iv-who" people={found?.data ?? []} value={d.candidate} onChange={(candidate) => set({ candidate })} /></Field>}
      {already && <p role="status" className="rounded-control bg-accent px-4 py-3">{who.full_name} already has an interview on {dayOf(already.starts_at)} at {timeOf(already.starts_at)}.</p>}
      {!interview && (
        <Field label="Job" id="iv-job">
          <Dropdown id="iv-job" value={d.job} onChange={(v) => set({ job: v })}
            options={[{ value: "", label: "No job in particular" }, ...(jobs?.data ?? (givenJob ? [givenJob] : [])).map((j) => ({ value: j._id ?? "", label: j.job_title, hint: j.employer_name }))]} />
        </Field>
      )}
      <div className="grid gap-6 sm:grid-cols-3">
        <Field label="Day" id="iv-day" problem={problems.day}><Input id="iv-day" type="date" min={toDay(new Date())} value={d.day} aria-invalid={!!problems.day} onChange={(e) => set({ day: e.target.value })} /></Field>
        <Field label="Time" id="iv-time" problem={problems.time}><Input id="iv-time" type="time" value={d.time} aria-invalid={!!problems.time} onChange={(e) => set({ time: e.target.value })} /></Field>
        <Field label="Length" id="iv-length"><Dropdown id="iv-length" value={String(d.minutes)} onChange={(v) => set({ minutes: Number(v) })} options={LENGTHS.map((n) => ({ value: String(n), label: `${n} minutes` }))} /></Field>
      </div>
      <Choice label="Where it is held" value={d.held} onChange={(held) => set({ held })} options={[{ value: "link", label: "Online, on a link" }, { value: "address", label: "In person, at an address" }]} />
      {d.held === "link"
        ? <Field label="Interview link" id="iv-place" problem={problems.place} hint="From Google Meet, Zoom or the like. You can add it later, and it is emailed then."><Input id="iv-place" type="url" inputMode="url" placeholder="https://" value={d.link} aria-invalid={!!problems.place} aria-describedby="iv-place-note" onChange={(e) => set({ link: e.target.value })} /></Field>
        : <Field label="Address of the interview" id="iv-place" problem={problems.place} hint="The street, area and city. A landmark or bus stop helps them find it."><Textarea id="iv-place" rows={3} autoComplete="off" value={d.address} aria-invalid={!!problems.place} aria-describedby="iv-place-note" onChange={(e) => set({ address: e.target.value })} /></Field>}
      <div className="grid gap-6 sm:grid-cols-2">
        <Field label="Who they will meet" id="iv-with" problem={problems.interviewer}><Input id="iv-with" value={d.interviewer} aria-invalid={!!problems.interviewer} onChange={(e) => set({ interviewer: e.target.value })} /></Field>
        <Field label="Number they can call" id="iv-call"><Input id="iv-call" type="tel" value={d.call} onChange={(e) => set({ call: e.target.value })} /></Field>
      </div>
      <Field label="Anything else they should know" id="iv-extra"><Textarea id="iv-extra" rows={2} placeholder="Have your ID card with you." value={d.extra} onChange={(e) => set({ extra: e.target.value })} /></Field>
      <label className="flex items-center gap-3 min-h-11 cursor-pointer">
        <Checkbox checked={email} onCheckedChange={(v) => setEmail(v === true)} />
        <span>Email this to {who?.email || "the candidate"}</span>
      </label>
    </FormDialog>
  );
};
