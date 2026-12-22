// What the dashboard and analytics say about hiring, counted from the records
// themselves. Tested in tests/hiringStats.test.ts.
import type { Employee, Interview, LeavingWay } from "../interface/hiring.interface";
import { DECISION, LEAVING, atWork, stageOf } from "./hiring.ts";
import { fullPhone } from "./phone.ts";

type Dates = { from?: string; to?: string };
const DAY = 86_400_000;
const mean = (xs: number[]) => Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10;

/** The day of a moment, in the reader's own time. A bare day stays as it is written. */
export const ownDay = (value: string) => {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const d = new Date(value);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const within = (dates: Dates, value?: string | null) =>
  !!value && (!dates.from || !dates.to || (ownDay(value) >= dates.from && ownDay(value) <= dates.to));

/** A person at work is due a rating this long after the last one, or after they started. */
export const RATE_EVERY = 90;
export const isDue = (e: Employee, now: number) => {
  if (e.ended_on) return false;
  const last = e.entries.filter((x) => x.kind === "review").map((x) => x.on).sort().at(-1) ?? e.started_on;
  return now - new Date(last).getTime() > RATE_EVERY * DAY;
};

/** What waits for a person in the team, as things stand now. */
export const waitingOn = (interviews: Interview[], employees: Employee[], now = Date.now()) => {
  const coming = interviews.filter((i) => stageOf(i, now) === "coming");
  // A hire decided on is finished once there is an employee record that began after the interview.
  const recorded = (i: Interview) => employees.some((e) => e.candidate._id === i.candidate._id && e.entries.some((x) => x.kind === "hired" && x.at >= i.starts_at));
  return {
    outcome: interviews.filter((i) => stageOf(i, now) === "waiting").length,
    otherTime: coming.filter((i) => i.reply === "other_time").length,
    noLink: coming.filter((i) => i.held === "link" && !i.place).length,
    noPhone: new Set(coming.filter((i) => !fullPhone(i.candidate.phone)).map((i) => i.candidate._id)).size,
    undecided: interviews.filter((i) => i.status === "done" && i.outcome?.decision === "undecided").length,
    toHire: interviews.filter((i) => i.status === "done" && i.outcome?.decision === "hire" && !recorded(i)).length,
    toRate: employees.filter((e) => isDue(e, now)).length,
  };
};

export const hiringCounts = (interviews: Interview[], employees: Employee[], dates: Dates) => {
  const over = interviews.filter((i) => within(dates, i.starts_at));
  const held = over.filter((i) => i.status === "done");
  const missed = over.filter((i) => i.status === "missed").length;
  const hired = employees.filter((e) => within(dates, e.started_on));
  return {
    held: held.length,
    missed,
    /** Share of the people expected who came. Null when nobody was. */
    came: held.length + missed ? Math.round((held.length / (held.length + missed)) * 100) : null,
    interviewed: new Set(held.map((i) => i.candidate._id)).size,
    hired: hired.length,
    working: hired.filter((e) => !e.ended_on).length,
    left: employees.filter((e) => within(dates, e.ended_on)).length,
  };
};

/** How each interview ended. Cancelled ones never took place, so they are left out. */
export const interviewEnds = (interviews: Interview[], dates: Dates) => {
  const over = interviews.filter((i) => within(dates, i.starts_at) && (i.status === "done" || i.status === "missed"));
  if (!over.length) return [];
  return [
    ...(["hire", "second", "reject", "undecided"] as const).map((d) => ({ label: DECISION[d], value: over.filter((i) => i.status === "done" && (i.outcome?.decision ?? "undecided") === d).length })),
    { label: "Did not come", value: over.filter((i) => i.status === "missed").length },
  ];
};

/** Each trait of each person that was both tested and rated at work. People who left count too: they are half the answer. */
const pairs = (employees: Employee[]) => employees.flatMap((e) => {
  const ratings = atWork(e.entries);
  return e.test.flatMap((t) => {
    const rating = ratings.get(t.trait.toLowerCase())?.rating;
    return rating == null || t.percentage == null ? [] : [{ person: e._id, score: t.percentage, rating }];
  });
});
const BANDS = [
  { label: "Scored 80% or more", from: 80 },
  { label: "Scored 70% to 79%", from: 70 },
  { label: "Scored below 70%", from: 0 },
];
/** The average rating at work for high, middle and low test scores. If the test works, it falls from one to the next. */
export const testAgainstWork = (employees: Employee[]) => {
  const all = pairs(employees);
  return {
    people: new Set(all.map((p) => p.person)).size,
    bands: BANDS.flatMap(({ label, from }, k) => {
      const here = all.filter((p) => p.score >= from && (k === 0 || p.score < BANDS[k - 1].from));
      return here.length ? [{ label, value: mean(here.map((p) => p.rating)), ratings: here.length }] : [];
    }),
  };
};

/** The average of everyone's latest rating of each trait, best first. */
export const traitsAtWork = (employees: Employee[]) => {
  const found = new Map<string, { label: string; ratings: number[] }>();
  for (const e of employees) {
    const latest = atWork(e.entries);
    const names = new Map(e.entries.flatMap((x) => (x.kind === "review" ? x.ratings.map((r) => [r.trait.toLowerCase(), r.trait] as const) : [])));
    for (const [key, { rating }] of latest) {
      const trait = found.get(key) ?? { label: names.get(key) ?? key, ratings: [] };
      trait.ratings.push(rating);
      found.set(key, trait);
    }
  }
  return [...found.values()].map((t) => ({ label: t.label, value: mean(t.ratings), people: t.ratings.length })).sort((a, b) => b.value - a.value);
};

/** How people left. Only an owner is sent the way, so for anyone else this is empty. */
export const waysOfLeaving = (employees: Employee[], dates: Dates) => {
  const ways = employees.filter((e) => within(dates, e.ended_on)).flatMap((e) => e.entries.flatMap((x) => (x.kind === "left" && x.way ? [x.way] : [])));
  return ways.length ? (Object.keys(LEAVING) as LeavingWay[]).map((w) => ({ label: LEAVING[w], value: ways.filter((x) => x === w).length })) : [];
};
