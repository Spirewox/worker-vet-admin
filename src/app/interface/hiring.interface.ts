/** What the candidate has said to the invitation. */
export type Reply = "waiting" | "coming" | "other_time" | "not_coming";
/** How the invitation reached them. Never a kind of interview. */
export type Way = "call" | "whatsapp" | "email" | "app";
export type Decision = "hire" | "second" | "reject" | "undecided";

export interface Person { _id: string; full_name: string; email: string; phone?: string | null }
export interface JobRef { _id: string; job_title: string; employer_name?: string }
export interface TraitRating { trait: string; rating: number; example: string }

export interface Contact { _id: string; way: Way; reply?: Reply; note?: string; by: string; at: string }

export interface Interview {
  _id: string;
  candidate: Person;
  job?: JobRef | null;
  round: number;
  starts_at: string;
  minutes: number;
  /** Where it is held: on a link, or at an address. */
  held: "link" | "address";
  /** Empty while the link is still to be added. */
  place: string;
  interviewer: string;
  /** Anything else for the candidate to read, such as what to have ready. */
  extra?: string;
  /** The number the candidate can call about it. */
  call_number?: string;
  reply: Reply;
  status: "scheduled" | "done" | "missed" | "cancelled";
  contacts: Contact[];
  emailed_at?: string | null;
  outcome?: { decision: Decision; notes: string; ratings: TraitRating[]; by: string; at: string };
}

export interface Correction { _id: string; text: string; by: string; at: string }
interface EntryBase { _id: string; on: string; by: string; at: string; corrections: Correction[] }
export type Entry = EntryBase & (
  | { kind: "hired"; job_title: string }
  | { kind: "review"; ratings: TraitRating[]; summary: string }
  | { kind: "promotion"; from: string; to: string; reason: string }
  /** `way` is sent only to an owner. */
  | { kind: "left"; way?: LeavingWay; note?: string }
);
export type LeavingWay = "resigned" | "contract_ended" | "dismissed";

export interface Employee {
  _id: string;
  candidate: Person;
  job_title: string;
  employer_name?: string;
  started_on: string;
  ended_on?: string | null;
  /** The test scores as they stood on the day of hiring. */
  test: { trait: string; percentage: number | null }[];
  /** Newest first. */
  entries: Entry[];
}

export type Ground = "conduct" | "performance" | "attendance" | "dishonesty" | "confidentiality" | "safety" | "other";
export interface Dismissal {
  ground: Ground;
  what_happened: string;
  decided_by: string;
  on: string;
  /** Null when they were asked and gave none. */
  own_account: string | null;
  by: string;
  at: string;
}
