// How the employees, interviews and jobs lists are narrowed and put in order.
// Tested in tests/listFilters.test.ts.
import type { Decision, Employee, Interview, LeavingWay, Reply } from "../interface/hiring.interface";
import type { IJob } from "../interface/job.interface";
import { isBetween, isOneOf, isWithin, paysWithin, salaryOf, type Allowed } from "./filters.ts";
import { DECISION, LEAVING, REPLY, atWork, ratingOf, stageOf } from "./hiring.ts";
import { isDue, ownDay } from "./hiringStats.ts";
import { fullPhone } from "./phone.ts";

const has = (words: (string | null | undefined)[], typed: string) => { const find = typed.trim().toLowerCase(); return !find || words.some((w) => w?.toLowerCase().includes(find)); };

/* ---- Employees ---- */
export const NO_EMPLOYEE_FILTERS = {
  job: [] as string[], employer: [] as string[], from: "", to: "", left_from: "", left_to: "", way: [] as string[],
  rated: "" as "" | "yes" | "no" | "due", trait: "", low: "", high: "", promoted: "" as "" | "yes" | "no",
  sort: "" as "" | "longest" | "high" | "low" | "rated" | "name",
};
export type EmployeeFilters = typeof NO_EMPLOYEE_FILTERS;
/** How someone left is for owners alone, so nobody else can ask for it, by an address either. */
export const employeeAnswers = (isOwner: boolean): Allowed<EmployeeFilters> => ({
  way: isOwner ? Object.keys(LEAVING) : [], rated: ["yes", "no", "due"], promoted: ["yes", "no"], sort: ["longest", "high", "low", "rated", "name"],
});
const lastRated = (e: Employee) => e.entries.filter((x) => x.kind === "review").map((x) => x.on).sort().at(-1);
/** The rating asked about: of one trait, or overall. */
const ratingFor = (e: Employee, trait: string) => (trait ? atWork(e.entries).get(trait.toLowerCase())?.rating : ratingOf(e)) ?? null;
/** What only concerns people who left is not asked of people at work, and the other way round. */
export const isEmployeeWanted = (e: Employee, f: EmployeeFilters, now = Date.now()) => {
  const left = !!e.ended_on;
  return isOneOf(f.job, e.job_title) && isOneOf(f.employer, e.employer_name) && isBetween(ownDay(e.started_on), f.from, f.to)
    && (!left || (isBetween(ownDay(e.ended_on!), f.left_from, f.left_to) && isOneOf(f.way, e.entries.flatMap((x) => (x.kind === "left" && x.way ? [x.way] : []))[0])))
    && (!f.rated || (f.rated === "due" ? left || isDue(e, now) : !!lastRated(e) === (f.rated === "yes")))
    && isWithin(ratingFor(e, f.trait), f.low, f.high)
    && (!f.trait || ratingFor(e, f.trait) != null)
    && (!f.promoted || e.entries.some((x) => x.kind === "promotion") === (f.promoted === "yes"));
};
export const sortEmployees = (all: Employee[], f: Pick<EmployeeFilters, "sort" | "trait">) => [...all].sort((a, b) => {
  const x = ratingFor(a, f.trait), y = ratingFor(b, f.trait);
  switch (f.sort) {
    case "name": return a.candidate.full_name.localeCompare(b.candidate.full_name);
    case "longest": return a.started_on.localeCompare(b.started_on);
    // Nobody rated goes last either way: no rating is not a low one.
    case "high": return (y ?? -1) - (x ?? -1);
    case "low": return (x ?? 99) - (y ?? 99);
    case "rated": return (lastRated(a) ?? "").localeCompare(lastRated(b) ?? "");
    default: return b.started_on.localeCompare(a.started_on);
  }
});

/* ---- Interviews ---- */
export type Result = Decision | "missed" | "cancelled";
export const RESULT: Record<Result, string> = { ...DECISION, missed: "Did not come", cancelled: "Cancelled" };
export const NO_INTERVIEW_FILTERS = {
  job: [] as string[], employer: [] as string[], interviewer: [] as string[], held: "" as "" | Interview["held"], from: "", to: "",
  round: "" as "" | "first" | "later", reply: [] as string[], needs: "" as "" | "link" | "phone" | "email", result: [] as string[],
};
export type InterviewFilters = typeof NO_INTERVIEW_FILTERS;
export const INTERVIEW_ANSWERS: Allowed<InterviewFilters> = {
  held: ["link", "address"], round: ["first", "later"], reply: Object.keys(REPLY) as Reply[], needs: ["link", "phone", "email"], result: Object.keys(RESULT),
};
const resultOf = (i: Interview): Result => (i.status === "missed" || i.status === "cancelled" ? i.status : i.outcome?.decision ?? "undecided");
/** What is still to be done is asked only of interviews to come, and how it ended only of past ones. */
export const isInterviewWanted = (i: Interview, f: InterviewFilters, now = Date.now()) => {
  const stage = stageOf(i, now);
  return isOneOf(f.job, i.job?.job_title) && isOneOf(f.employer, i.job?.employer_name) && isOneOf(f.interviewer, i.interviewer)
    && (!f.held || i.held === f.held) && isBetween(ownDay(i.starts_at), f.from, f.to) && (!f.round || i.round > 1 === (f.round === "later"))
    && (stage === "past" ? isOneOf(f.result, resultOf(i)) : isOneOf(f.reply, i.reply))
    && (!f.needs || stage !== "coming" || (f.needs === "link" ? i.held === "link" && !i.place : f.needs === "phone" ? !fullPhone(i.candidate.phone) : !i.emailed_at));
};

/* ---- Jobs ---- */
export const NO_JOB_FILTERS = {
  department: [] as string[], employer: [] as string[], place: [] as string[], standing: "" as "" | "open" | "closed", pay_from: "", pay_to: "",
  people_from: "", people_to: "", from: "", to: "", asks: "" as "" | "yes" | "no", sort: "" as "" | "people" | "pay" | "title",
};
export type JobFilters = typeof NO_JOB_FILTERS;
export const JOB_ANSWERS: Allowed<JobFilters> = { standing: ["open", "closed"], asks: ["yes", "no"], sort: ["people", "pay", "title"] };
export const departmentOf = (j: IJob) => (typeof j.department === "string" ? { _id: j.department, department_name: "" } : j.department);
export const isJobWanted = (j: IJob, f: JobFilters, typed = "") => {
  const department = departmentOf(j);
  return has([j.job_title, j.employer_name, j.location, department?.department_name], typed)
    && isOneOf(f.department, department?._id) && isOneOf(f.employer, j.employer_name?.trim()) && isOneOf(f.place, j.location?.trim())
    && (!f.standing || !!j.is_active === (f.standing === "open")) && paysWithin(j.salary_range, f.pay_from, f.pay_to)
    && isWithin(j.application_count ?? 0, f.people_from, f.people_to) && isBetween(j.createdAt && ownDay(String(j.createdAt)), f.from, f.to)
    && (!f.asks || (!!j.min_score || !!j.required_skills?.length) === (f.asks === "yes"));
};
const time = (j: IJob) => (j.createdAt ? new Date(j.createdAt).getTime() : 0);
export const sortJobs = (all: IJob[], sort: JobFilters["sort"]) => [...all].sort((a, b) =>
  sort === "title" ? a.job_title.localeCompare(b.job_title) : sort === "people" ? (b.application_count ?? 0) - (a.application_count ?? 0)
    : sort === "pay" ? (salaryOf(b.salary_range)?.[1] ?? -1) - (salaryOf(a.salary_range)?.[1] ?? -1) : time(b) - time(a));

export const WAYS = (Object.keys(LEAVING) as LeavingWay[]).map((value) => ({ value, label: LEAVING[value] }));
