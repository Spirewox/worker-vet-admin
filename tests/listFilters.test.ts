import assert from "node:assert/strict";
import { test } from "node:test";
import type { Employee, Interview } from "../src/app/interface/hiring.interface.ts";
import type { IJob } from "../src/app/interface/job.interface.ts";
import { readFilters } from "../src/app/lib/filters.ts";
import { NO_EMPLOYEE_FILTERS, NO_INTERVIEW_FILTERS, NO_JOB_FILTERS, employeeAnswers, isEmployeeWanted, isInterviewWanted, isJobWanted, sortEmployees, sortJobs } from "../src/app/lib/listFilters.ts";

const NOW = new Date("2026-12-22T12:00:00").getTime();
const review = (on: string, trait: string, rating: number) => ({ kind: "review", on, ratings: [{ trait, rating, example: "Seen" }] });
const employee = (_id: string, more: object = {}, entries: object[] = []) => ({ _id, candidate: { _id, full_name: _id }, job_title: "Carer", employer_name: "Home", started_on: "2026-01-10", test: [], entries, ...more }) as unknown as Employee;
const staff = [
  employee("ada", {}, [review("2026-12-01", "Trust", 5), { kind: "promotion", on: "2026-11-01" }]),
  employee("bola", { employer_name: "Store", started_on: "2026-06-01" }, [review("2026-07-01", "Ethics", 2)]),
  employee("chi", { started_on: "2026-12-01" }),
  employee("dayo", { ended_on: "2026-10-05" }, [{ kind: "left", on: "2026-10-05", way: "resigned" }]),
];
const people = (more: Partial<typeof NO_EMPLOYEE_FILTERS>) => staff.filter((e) => isEmployeeWanted(e, { ...NO_EMPLOYEE_FILTERS, ...more }, NOW)).map((e) => e._id);

test("employees are narrowed by work, dates and ratings", () => {
  assert.equal(people({}).length, 4);
  assert.deepEqual(people({ employer: ["Store"] }), ["bola"]);
  assert.deepEqual(people({ from: "2026-06-01" }), ["bola", "chi"]);
  assert.deepEqual(people({ low: "4" }), ["ada"]);
  assert.deepEqual(people({ trait: "Ethics" }), ["bola"]);
  assert.deepEqual(people({ trait: "Trust", high: "3" }), []);
  assert.deepEqual(people({ promoted: "yes" }), ["ada"]);
});
test("questions about leaving are not asked of people at work, nor a due rating of people who left", () => {
  assert.deepEqual(people({ way: ["dismissed"] }), ["ada", "bola", "chi"]);
  assert.deepEqual(people({ left_from: "2026-10-01", left_to: "2026-10-31" }).length, 4);
  assert.deepEqual(people({ rated: "due" }), ["bola", "dayo"]);
});
test("only an owner can ask how people left", () => {
  const asked = new URLSearchParams("way=dismissed");
  assert.deepEqual(readFilters(NO_EMPLOYEE_FILTERS, asked, employeeAnswers(true)).way, ["dismissed"]);
  assert.deepEqual(readFilters(NO_EMPLOYEE_FILTERS, asked, employeeAnswers(false)).way, []);
});
test("nobody unrated comes first when sorting by rating", () => {
  const order = (sort: "high" | "low" | "longest") => sortEmployees(staff, { sort, trait: "" }).map((e) => e._id);
  assert.deepEqual(order("high").slice(0, 2), ["ada", "bola"]);
  assert.deepEqual(order("low").slice(0, 2), ["bola", "ada"]);
  assert.equal(order("longest").at(-1), "chi");
});

const interview = (_id: string, day: number, more: object = {}) => ({ _id, candidate: { _id, full_name: _id, phone: "0803 000 0001" }, job: { job_title: "Carer", employer_name: "Home" }, round: 1, starts_at: new Date(NOW + day * 86_400_000).toISOString(), minutes: 30, held: "link", place: "https://a.com", interviewer: "Tunde", reply: "waiting", status: "scheduled", emailed_at: "2026-12-01T10:00:00Z", contacts: [], ...more }) as unknown as Interview;
const met = [
  interview("a", 1, { place: "", reply: "other_time" }), interview("b", 2, { held: "address", place: "1 Sample Street", candidate: { _id: "b", full_name: "b" }, emailed_at: null, job: null }),
  interview("c", -3, { status: "done", round: 2, outcome: { decision: "hire" } }), interview("d", -4, { status: "missed", outcome: { decision: "reject" } }), interview("e", -5, { status: "done" }),
];
const asked = (more: Partial<typeof NO_INTERVIEW_FILTERS>, only = met) => only.filter((i) => isInterviewWanted(i, { ...NO_INTERVIEW_FILTERS, ...more }, NOW)).map((i) => i._id);
test("interviews are narrowed by place, what they need and how they ended", () => {
  const coming = met.slice(0, 2), past = met.slice(2);
  assert.deepEqual(asked({ held: "address" }), ["b"]);
  assert.deepEqual(asked({ needs: "link" }, coming), ["a"]);
  assert.deepEqual(asked({ needs: "phone" }, coming), ["b"]);
  assert.deepEqual(asked({ needs: "email" }, coming), ["b"]);
  assert.deepEqual(asked({ reply: ["other_time"] }, coming), ["a"]);
  assert.deepEqual(asked({ result: ["missed"] }, past), ["d"], "someone who did not come is not also Not taken on");
  assert.deepEqual(asked({ result: ["hire", "undecided"] }, past), ["c", "e"]);
  assert.deepEqual(asked({ round: "later" }), ["c"]);
  assert.deepEqual(asked({ employer: ["Home"] }).includes("b"), false);
});

const jobs = [
  { _id: "1", job_title: "Carer", department: { _id: "care", department_name: "Patient care" }, location: "Lagos ", salary_range: "₦240k - ₦280k", is_active: true, application_count: 4, createdAt: "2026-12-01T10:00:00Z", min_score: 70 },
  { _id: "2", job_title: "Clerk", department: "ops", location: "Abuja", is_active: false, employer_name: "Store" },
  { _id: "3", job_title: "Driver", department: "ops", location: "Lagos", salary_range: "₦1m", is_active: true, application_count: 9, createdAt: "2026-11-01T10:00:00Z" },
] as unknown as IJob[];
const found = (more: Partial<typeof NO_JOB_FILTERS>, typed = "") => jobs.filter((j) => isJobWanted(j, { ...NO_JOB_FILTERS, ...more }, typed)).map((j) => j._id);
test("jobs are narrowed by several answers at once", () => {
  assert.deepEqual(found({ place: ["Lagos"], standing: "open" }), ["1", "3"]);
  assert.deepEqual(found({ department: ["ops"] }), ["2", "3"]);
  assert.deepEqual(found({ pay_from: "250000", pay_to: "300000" }), ["1"]);
  assert.deepEqual(found({ people_to: "0" }), ["2"]);
  assert.deepEqual(found({ from: "2026-11-15" }), ["1"]);
  assert.deepEqual(found({ asks: "yes" }), ["1"]);
  assert.deepEqual(found({}, "patient"), ["1"]);
  assert.deepEqual(found({}, "store"), ["2"]);
});
test("jobs are put in order", () => {
  const order = (sort: "" | "people" | "pay" | "title") => sortJobs(jobs, sort).map((j) => j._id).join("");
  assert.equal(order(""), "132");
  assert.equal(order("people"), "312");
  assert.equal(order("pay"), "312");
  assert.equal(order("title"), "123");
});
