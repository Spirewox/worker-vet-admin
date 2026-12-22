// Sample answers for interviews and employees. Part of the dev-only mock layer.
// It keeps its own dates, counted from today, so nothing here is moved on.
import type { PipelineStatus } from "../hooks/useCandidates";
import type { Contact, Decision, Dismissal, Employee, Entry, Interview, JobRef, LeavingWay, Person, TraitRating } from "../interface/hiring.interface";
import { changeOf } from "./hiring";

export interface HiringWorld {
  person: (id: string) => Person | undefined;
  job: (id: string) => JobRef | undefined;
  traits: (id: string) => Employee["test"];
  /** Moves the person's application for that job, if they have one. */
  setStage: (candidate: string, stage: PipelineStatus, job?: string) => void;
  log: (action: string, target: string) => void;
  viewer: () => { name: string; owner: boolean };
}
type Body = Record<string, unknown>;

/** Refuses as the server would. */
const refuse = (status: number, message: string): never => {
  throw Object.assign(new Error(message), { isAxiosError: true, response: { status, data: { message } } });
};
const at = (days: number, hour = 10, minute = 0) => { const d = new Date(); d.setDate(d.getDate() + days); d.setHours(hour, minute, 0, 0); return d.toISOString(); };
const on = (days: number) => at(days, 12).slice(0, 10);
const rated = (...xs: [string, number, string][]): TraitRating[] => xs.map(([trait, rating, example]) => ({ trait, rating, example }));

export const createHiring = (world: HiringWorld) => {
  let made = 0;
  const id = (kind: string) => `${kind}-${++made}`;
  const stamp = () => ({ by: world.viewer().name, at: new Date().toISOString() });
  const who = (x: string) => world.person(x)!;
  const job = (x: string) => world.job(x) ?? null;
  const said = (way: Contact["way"], reply: Contact["reply"], note: string, days: number): Contact => ({ _id: id("said"), way, reply, note, by: "Tunde Bako", at: at(days, 15, 20) });
  const by = (days: number) => ({ by: "Tunde Bako", at: at(days, 16) });

  const interviews: Interview[] = [
    { _id: "in-1", candidate: who("u1"), job: job("job-1"), round: 1, starts_at: at(1, 10), minutes: 30, held: "link", place: "https://meet.google.com/sample-link", interviewer: "Tunde Bako", extra: "Have your ID card with you.", call_number: "0800 000 0000", reply: "coming", status: "scheduled", emailed_at: at(-1, 9), contacts: [said("call", "coming", "Will join on a sister's phone.", -1)] },
    { _id: "in-2", candidate: who("u3"), job: null, round: 1, starts_at: at(3, 14, 30), minutes: 45, held: "link", place: "", interviewer: "Admin User", call_number: "0800 000 0000", reply: "waiting", status: "scheduled", emailed_at: at(-1, 8), contacts: [] },
    { _id: "in-3", candidate: who("u2"), job: job("job-2"), round: 1, starts_at: at(-1, 11), minutes: 30, held: "link", place: "https://meet.google.com/sample-link", interviewer: "Tunde Bako", reply: "coming", status: "scheduled", emailed_at: at(-5, 9), contacts: [said("whatsapp", "coming", "", -4)] },
  ];

  const entry = (days: number, more: Record<string, unknown>) => ({ _id: id("entry"), on: on(days), ...by(days), corrections: [], ...more }) as unknown as Entry;
  const employees: Employee[] = [
    {
      _id: "em-1", candidate: { _id: "s1", full_name: "Ngozi Ade", email: "ngozi.ade@example.com", phone: "+234 800 000 0011" }, job_title: "Senior care assistant", employer_name: "Sample Residential Home", started_on: on(-240),
      test: [["Trust", 83], ["Integrity", 80], ["Ethics", 79], ["Communication", 71], ["Professionalism", 77]].map(([trait, percentage]) => ({ trait: String(trait), percentage: Number(percentage) })),
      entries: [
        entry(-20, { kind: "promotion", from: "Care assistant", to: "Senior care assistant", reason: "Led the night shift for two months while the post was empty." }),
        entry(-60, { kind: "review", summary: "Trusted with the medicine round.", ratings: rated(["Trust", 5, "Reported their own mistake on a medicine chart within the hour."], ["Communication", 4, "Handover notes are now complete every shift."], ["Professionalism", 4, "On time for every shift since May."]) }),
        entry(-150, { kind: "review", summary: "", ratings: rated(["Trust", 4, "Kept keys and records as asked."], ["Communication", 2, "Three handover notes missed what the next shift needed."]) }),
        entry(-240, { kind: "hired", job_title: "Care assistant" }),
      ],
    },
    {
      _id: "em-2", candidate: { _id: "s2", full_name: "Sola Bello", email: "sola@example.com", phone: "+234 800 000 0012" }, job_title: "Stock clerk", employer_name: "Sample Wholesale Store", started_on: on(-300), ended_on: on(-90),
      test: [["Trust", 72], ["Integrity", 70], ["Ethics", 74], ["Communication", 81]].map(([trait, percentage]) => ({ trait: String(trait), percentage: Number(percentage) })),
      entries: [
        entry(-90, { kind: "left", way: "dismissed" }),
        entry(-180, { kind: "review", summary: "", ratings: rated(["Integrity", 2, "Two stock counts were signed before they were done."], ["Communication", 4, "Clear with drivers and with the store."]) }),
        entry(-300, { kind: "hired", job_title: "Stock clerk" }),
      ],
    },
  ];
  const dismissals: Record<string, Dismissal> = {
    "em-2": { ground: "dishonesty", what_happened: "Signed four stock counts that had not been done, after a written warning for the same thing.", decided_by: "The store manager", on: on(-90), own_account: "Said that the counts were done late, because the store was short of staff.", ...by(-90) },
  };

  // Enough made-up history for analytics to have something to count.
  const TRAITS = ["Trust", "Integrity", "Ethics", "Communication", "Professionalism"];
  const CARE = { _id: "job-1", job_title: "Care assistant", employer_name: "Sample Residential Home" };
  const STORE = { _id: "job-2", job_title: "Operations coordinator", employer_name: "Sample Wholesale Store" };
  type Past = { name: string; job: JobRef; met: number; end: Decision | "missed"; tested?: number[]; rated?: (number | null)[]; ratedOn?: number; left?: [days: number, way: LeavingWay] };
  const history: Past[] = [
    { name: "Kemi Lawal", job: CARE, met: -320, end: "hire", tested: [91, 88, 84, 76, 82], rated: [5, 4, 4, 4, 5], ratedOn: -40 },
    { name: "Uche Nwosu", job: STORE, met: -290, end: "hire", tested: [74, 71, 69, 66, 78], rated: [3, 3, null, 2, 4], ratedOn: -120 },
    { name: "Halima Musa", job: CARE, met: -250, end: "hire", tested: [86, 82, 80, 73, 75], rated: [4, 5, 4, 3, 4], ratedOn: -30 },
    { name: "Emeka Okoro", job: STORE, met: -210, end: "hire", tested: [68, 72, 63, 70, 65], rated: [2, 3, 3, 3, 2], ratedOn: -130, left: [-75, "resigned"] },
    { name: "Zainab Bala", job: CARE, met: -160, end: "hire", tested: [83, 79, 77, 85, 81], rated: [4, 4, 3, 5, 4], ratedOn: -25 },
    { name: "Tobi Ade", job: STORE, met: -130, end: "hire", tested: [77, 80, 71, 62, 72], rated: [4, 4, 3, 3, null], ratedOn: -50, left: [-20, "contract_ended"] },
    { name: "Grace Effiong", job: CARE, met: -70, end: "hire", tested: [88, 90, 76, 78, 84] },
    { name: "Ibrahim Sani", job: STORE, met: -24, end: "hire", tested: [81, 75, 73, 74, 79] },
    { name: "Funke Alabi", job: CARE, met: -110, end: "reject" },
    { name: "Peter Udo", job: STORE, met: -62, end: "missed" },
    { name: "Amaka Eze", job: CARE, met: -45, end: "reject" },
    { name: "David Ojo", job: STORE, met: -18, end: "missed" },
    { name: "Bisi Coker", job: CARE, met: -12, end: "second" },
    { name: "Yusuf Bello", job: STORE, met: -6, end: "undecided" },
  ];
  history.forEach((h, n) => {
    const candidate: Person = { _id: `h${n + 1}`, full_name: h.name, email: `${h.name.toLowerCase().replace(" ", ".")}@example.com`, phone: `+234 800 000 00${n + 21}` };
    interviews.push({
      _id: id("in-past"), candidate, job: h.job, round: 1, starts_at: at(h.met, 11), minutes: 30, held: "link", place: "https://meet.google.com/sample-link", interviewer: "Tunde Bako", reply: "coming", emailed_at: at(h.met - 4, 9), contacts: [],
      status: h.end === "missed" ? "missed" : "done", outcome: { decision: h.end === "missed" ? "reject" : h.end, notes: "", ratings: [], ...by(h.met) },
    });
    if (h.end !== "hire") return;
    const start = h.met + 7;
    employees.push({
      _id: id("em-past"), candidate, job_title: h.job.job_title, employer_name: h.job.employer_name, started_on: on(start), ended_on: h.left ? on(h.left[0]) : null,
      test: TRAITS.map((trait, k) => ({ trait, percentage: h.tested?.[k] ?? null })),
      entries: [
        ...(h.left ? [entry(h.left[0], { kind: "left", way: h.left[1] })] : []),
        ...(h.rated ? [entry(h.ratedOn!, { kind: "review", summary: "", ratings: TRAITS.flatMap((trait, k) => (h.rated![k] ? [{ trait, rating: h.rated![k]!, example: "Sample note of what was seen." }] : [])) })] : []),
        entry(start, { kind: "hired", job_title: h.job.job_title }),
      ],
    });
  });

  // Only an owner is sent how a person left.
  const shown = (e: Employee): Employee => world.viewer().owner ? e
    : { ...e, entries: e.entries.map((x) => { if (x.kind !== "left") return x; const { way: _way, note: _note, ...rest } = x; void _way; void _note; return { ...rest, corrections: [] }; }) };

  return (method: string, path: string, params: URLSearchParams, body: Body): unknown => {
    const person = method === "patch" && path.match(/^users\/candidates\/([^/]+)$/)?.[1];
    if (person) {
      const known = [...interviews, ...employees].map((x) => x.candidate).filter((c) => c._id === person);
      for (const c of known) c.phone = String(body.phone);
      world.log("changed phone number", (world.person(person) ?? known[0])?.full_name ?? "");
      return undefined; // The lists of candidates are kept outside, and change there.
    }
    const [area, own, part, sub, act] = path.split("/");
    const find = params.get("search")?.trim().toLowerCase() ?? "";
    const matches = (x: { candidate: Person }, ...more: (string | undefined)[]) => !find || [x.candidate.full_name, ...more].some((w) => w?.toLowerCase().includes(find));

    if (area === "interviews") {
      if (method === "get" && !own) return { data: interviews.filter((i) => matches(i, i.job?.job_title, i.job?.employer_name)) };
      if (method === "post" && !own) {
        const candidate = world.person(String(body.candidate)) ?? refuse(404, "This candidate is not on record.");
        const made: Interview = {
          _id: id("in-new"), candidate, job: body.job ? job(String(body.job)) : null, round: interviews.filter((i) => i.candidate._id === candidate._id && i.status === "done" && i.outcome?.decision === "second").length + 1,
          starts_at: String(body.starts_at), minutes: Number(body.minutes), held: body.held as Interview["held"], place: String(body.place ?? ""), interviewer: String(body.interviewer), extra: String(body.extra ?? ""), call_number: String(body.call_number ?? ""),
          reply: "waiting", status: "scheduled", contacts: [], emailed_at: body.send_email ? new Date().toISOString() : null,
        };
        interviews.push(made);
        if (made.job) world.setStage(candidate._id, "interview", made.job._id);
        world.log("invited to interview", candidate.full_name);
        return made;
      }
      const i = interviews.find((x) => x._id === own) ?? refuse(404, "This interview is not on record.");
      if (method === "patch") {
        const { message, send_email, ...change } = body; void message;
        if (change.starts_at && ["moved", "place", "both"].includes(changeOf(i, { ...i, ...change }))) i.reply = "waiting";
        Object.assign(i, change);
        if (send_email) i.emailed_at = new Date().toISOString();
        world.log(change.status === "cancelled" ? "cancelled interview" : "changed interview", i.candidate.full_name);
        return i;
      }
      if (part === "contacts") {
        if (body.reply) i.reply = body.reply as Interview["reply"];
        i.contacts = [{ _id: id("said"), way: body.way as Contact["way"], reply: body.reply as Contact["reply"], note: String(body.note ?? ""), ...stamp() }, ...i.contacts];
        return i;
      }
      if (part === "outcome") {
        i.status = body.came === false ? "missed" : "done";
        i.outcome = { decision: body.decision as "hire", notes: String(body.notes ?? ""), ratings: (body.ratings as TraitRating[]) ?? [], ...stamp() };
        if (body.decision === "reject") world.setStage(i.candidate._id, "rejected", i.job?._id);
        world.log("recorded interview", i.candidate.full_name);
        return i;
      }
    }

    if (area === "employees") {
      if (method === "get" && !own) {
        const candidate = params.get("candidate");
        return { data: employees.filter((e) => (!candidate || e.candidate._id === candidate) && matches(e, e.job_title, e.employer_name)).map(shown) };
      }
      if (method === "post" && !own) {
        const candidate = world.person(String(body.candidate)) ?? refuse(404, "This candidate is not on record.");
        const e: Employee = { _id: id("em-new"), candidate, job_title: String(body.job_title), employer_name: String(body.employer_name ?? ""), started_on: String(body.started_on), ended_on: null, test: world.traits(candidate._id), entries: [{ _id: id("entry"), kind: "hired", job_title: String(body.job_title), on: String(body.started_on), corrections: [], ...stamp() }] };
        employees.unshift(e);
        world.setStage(candidate._id, "hired", body.job as string | undefined);
        world.log("hired", candidate.full_name);
        return shown(e);
      }
      const e = employees.find((x) => x._id === own) ?? refuse(404, "This employee is not on record.");
      const name = e.candidate.full_name;
      const add = (more: Record<string, unknown>) => { e.entries.unshift({ _id: id("entry"), corrections: [], ...stamp(), ...more } as unknown as Entry); e.entries.sort((a, b) => b.on.localeCompare(a.on)); };
      if (method === "get" && !part) return shown(e);
      if (part === "dismissal") {
        if (!world.viewer().owner) refuse(403, "Only an owner can read this.");
        world.log("read dismissal record", name);
        return dismissals[e._id] ?? refuse(404, "There is no dismissal on record.");
      }
      if (part === "reviews") { add({ kind: "review", on: body.on, ratings: body.ratings, summary: body.summary }); world.log("rated employee", name); return shown(e); }
      if (part === "promotions") { add({ kind: "promotion", on: body.on, from: e.job_title, to: body.to, reason: body.reason }); e.job_title = String(body.to); world.log("recorded promotion", name); return shown(e); }
      if (part === "leaving") {
        if (body.way === "dismissed") {
          if (!world.viewer().owner) refuse(403, "Only an owner can record a dismissal.");
          dismissals[e._id] = { ...(body.dismissal as Dismissal), on: String(body.on), ...stamp() };
        }
        add({ kind: "left", on: body.on, way: body.way, note: body.note });
        e.ended_on = String(body.on);
        world.log("recorded leaver", name);
        return shown(e);
      }
      if (part === "entries" && act === "corrections") {
        const x = e.entries.find((y) => y._id === sub) ?? refuse(404, "This entry is not on record.");
        x.corrections = [...x.corrections, { _id: id("fix"), text: String(body.text), ...stamp() }];
        world.log("added correction", name);
        return shown(e);
      }
    }
    return undefined;
  };
};
