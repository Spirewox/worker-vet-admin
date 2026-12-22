// The rules of hiring that no single screen owns. Tested in tests/hiring.test.ts.
import type { Decision, Employee, Entry, Ground, Interview, LeavingWay, Reply, Way } from "../interface/hiring.interface";
import { fullPhone } from "./phone.ts";

export const REPLY: Record<Reply, { label: string; variant: "outline" | "success" | "warning" | "destructive" }> = {
  waiting: { label: "No answer yet", variant: "outline" },
  coming: { label: "Coming", variant: "success" },
  other_time: { label: "Wants another time", variant: "warning" },
  not_coming: { label: "Not coming", variant: "destructive" },
};
export const WAY: Record<Way, string> = { call: "Phone call", whatsapp: "WhatsApp", email: "Email", app: "Their account" };
export const DECISION: Record<Decision, string> = { hire: "Hire", second: "Second interview", reject: "Not taken on", undecided: "Not decided yet" };
export const LEAVING: Record<LeavingWay, string> = { resigned: "Resigned", contract_ended: "Contract ended", dismissed: "Dismissed" };
export const GROUND: Record<Ground, string> = {
  conduct: "Conduct", performance: "Performance", attendance: "Attendance", dishonesty: "Dishonesty",
  confidentiality: "Breach of confidentiality", safety: "Safety", other: "Another reason",
};
/** What each rating means, from 1 to 5. */
export const RATING = ["Poor", "Below what the job needs", "Meets what the job needs", "Good", "Excellent"];

export const whatsAppUrl = (phone: string | null | undefined, text: string) => {
  const number = fullPhone(phone);
  return number && `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
};
export const callUrl = (phone?: string | null) => { const number = fullPhone(phone); return number && `tel:+${number}`; };

/** A web address, with https put in front if it was left off. Null when it is not one. */
export const interviewLink = (typed: string): string | null => {
  const text = typed.trim();
  if (!text || /\s/.test(text)) return null;
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:/i.test(text) ? text : `https://${text}`);
    if (!/^https?:$/.test(url.protocol) || url.username || !/\.[a-z]{2,}$/i.test(url.hostname)) return null;
    return url.href;
  } catch { return null; }
};

/** The address on a map. */
export const mapUrl = (address: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address.trim().replace(/\s+/g, " "))}`;

type Held = Pick<Interview, "starts_at" | "held" | "place">;
/** What the candidate has to be told after a change. "invite" when neither the time nor the place is new. */
export const changeOf = (was: Held, now: Held): "invite" | "moved" | "place" | "both" | "link" => {
  const moved = new Date(was.starts_at).getTime() !== new Date(now.starts_at).getTime();
  const placed = was.held !== now.held || (now.held === "address" && was.place.trim() !== now.place.trim());
  if (moved) return placed ? "both" : "moved";
  if (placed) return "place";
  return now.held === "link" && now.place && now.place !== was.place ? "link" : "invite";
};

const day = (d: Date) => d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).replace(/^(\w+) /, "$1, ");
export const dayOf = (iso: string) => day(new Date(iso));
export const timeOf = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

type Invited = Pick<Interview, "starts_at" | "minutes" | "held" | "place" | "interviewer"> & {
  candidate: { full_name: string; phone?: string | null }; job?: { job_title: string; employer_name?: string } | null; extra?: string; call_number?: string;
  /** Where the candidate signs in. Given, anyone without a number that can be called is asked to add one there. */
  sign_in?: string;
};
/** The words sent to the candidate, by email and by WhatsApp alike. */
export const invitation = (i: Invited, about: ReturnType<typeof changeOf> | "cancelled" = "invite") => {
  const role = i.job ? [i.job.job_title, i.job.employer_name].filter(Boolean).join(" at ") : "";
  const forRole = role ? ` for ${role}` : "";
  const contact = i.call_number ? `call ${i.call_number}` : "reply to this message";
  const first = i.candidate.full_name.trim().split(/\s+/)[0] || "there";
  if (about === "cancelled") return {
    subject: `Your interview${forRole} is cancelled`,
    body: `Hello ${first},\n\nYour interview${forRole} on ${dayOf(i.starts_at)} is cancelled. You do not need to do anything.\n\nIf you have a question, ${contact}.\n\nWorkervet`,
  };
  const lead = {
    invite: { subject: `Your interview${forRole}`, line: `You are invited to an interview${forRole}${i.held === "address" ? ", in person" : ""}.` },
    moved: { subject: `New time for your interview${forRole}`, line: `Your interview${forRole} has a new time.` },
    place: { subject: `New place for your interview${forRole}`, line: `Your interview${forRole} will now be held ${i.held === "address" ? "in person, at the address below" : "online"}.` },
    both: { subject: `New time and place for your interview${forRole}`, line: `Your interview${forRole} has a new time and place.` },
    link: { subject: `The link for your interview${forRole}`, line: `Here is the link for your interview${forRole}.` },
  }[about];
  const where = i.held === "address" ? `Address: ${i.place.trim()}` : i.place ? `Link: ${i.place}` : "We will send you the link before the day.";
  const how = i.held === "link" && i.place ? "\n\nAt the time of the interview, open the link on your phone or computer." : "";
  const phone = i.candidate.phone?.trim();
  const askPhone = i.sign_in && !fullPhone(phone)
    && `${phone ? "The phone number we have for you is not whole" : "We do not have a phone number for you"}. Sign in at ${i.sign_in} and ${phone ? "correct" : "add"} it, or ${i.call_number ? `call ${i.call_number} and tell us` : "send it in a reply to this message"}, so that we can reach you about your interview.`;
  return {
    subject: lead.subject,
    body: [
      `Hello ${first},`,
      lead.line,
      [`Day: ${dayOf(i.starts_at)}`, `Time: ${timeOf(i.starts_at)}, for about ${i.minutes} minutes`, where, i.interviewer && `You will meet: ${i.interviewer}`].filter(Boolean).join("\n") + how,
      i.extra?.trim(),
      `If the time does not suit you, ${contact}.`,
      askPhone,
      "Workervet",
    ].filter(Boolean).join("\n\n"),
  };
};

/** Coming up, waiting for someone to write down how it went, or over. */
export const stageOf = (i: Pick<Interview, "starts_at" | "minutes" | "status">, now = Date.now()): "coming" | "waiting" | "past" =>
  i.status !== "scheduled" ? "past" : new Date(i.starts_at).getTime() + i.minutes * 60_000 > now ? "coming" : "waiting";

/** The latest rating of each trait, and the one before it. Keyed in small letters. */
export const atWork = (entries: Entry[]) => {
  const found = new Map<string, { rating: number; before?: number }>();
  const reviews = entries.filter((e) => e.kind === "review").sort((a, b) => a.on.localeCompare(b.on) || (a.at ?? "").localeCompare(b.at ?? ""));
  for (const review of reviews) for (const r of review.ratings) {
    const key = r.trait.toLowerCase();
    found.set(key, { rating: r.rating, before: found.get(key)?.rating });
  }
  return found;
};
/** The average of the latest ratings, to one decimal. Null when nothing was rated. */
export const overall = (ratings: ReturnType<typeof atWork>) => {
  const all = [...ratings.values()].map((r) => r.rating);
  return all.length ? Math.round((all.reduce((a, b) => a + b, 0) / all.length) * 10) / 10 : null;
};
export const ratingOf = (e: Pick<Employee, "entries">) => overall(atWork(e.entries));
