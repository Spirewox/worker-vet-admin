import assert from "node:assert/strict";
import { test } from "node:test";
import { createRecruiting, type RecruitingWorld } from "../src/app/lib/mockRecruiting.ts";
import { MOVES, STAGES, pageWindow } from "../src/app/lib/pipeline.ts";

const AT = "2026-12-01T10:00:00Z";
const person = (_id: string, full_name: string, phone = "") => ({ _id, full_name, email: `${_id}@example.com`, phone, cv: null, target: "care", registered: AT });
const setup = (level: "owner" | "recruiter" | "viewer" = "owner") => {
  const results: Record<string, number> = { a: 90, b: 40, c: 80 };
  const applied: Record<string, { _id: string; job_title: string; status: string; applied_at: string }[]> = { a: [{ _id: "h1", job_title: "Carer", status: "shortlisted", applied_at: AT }] };
  const jobs = [{ _id: "j1", job_title: "Carer", department: "care", is_active: true }, { _id: "j2", job_title: "Closed", department: "care", is_active: false }];
  const world: RecruitingWorld = {
    candidates: [person("a", "Ada Obi"), person("b", "Bola Eze"), person("c", "=Chidi")],
    departments: [{ _id: "care", department_name: "Patient care" }],
    skills: [{ _id: "t", skill_name: "Trust" }],
    jobs: () => jobs as unknown as ReturnType<RecruitingWorld["jobs"]>,
    tests: (id) => [{ date: AT, department_name: "Patient care", percentage: results[id], result: results[id] >= 70 ? "pass" : "fail", skills: [] }],
    traits: (id) => [["Trust", results[id]]],
    applied: (id) => applied[id] ?? [],
    questions: () => Array.from({ length: 5 }, (_, i) => ({ _id: `q${i}`, skill_category: "t", question_text: `Question ${i}`, time_seconds: 20, options: [{ _id: "o1", content: "Yes" }, { _id: "o2", content: "No" }], correct_option_index: 0 })),
    viewer: () => ({ _id: "me", name: "Tunde Bako", level }),
    log: () => {}, date: (iso) => iso,
  };
  const r = createRecruiting(world);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const ask = (method: string, path: string, body = {}, query = "") => r.answer(method, path, new URLSearchParams(query), body) as any;
  return { ...r, ask, applied };
};
const status = (code: number) => (e: { response: { status: number } }) => e.response.status === code;

test("only the server's moves are allowed, and a hire goes back to offer alone", () => {
  const { ask } = setup();
  assert.throws(() => ask("post", "jobs/applications/h1/status", { status: "hired" }), status(400));
  assert.equal(ask("post", "jobs/applications/h1/status", { status: "interview", notify: true }).email.sent, true);
  assert.equal(ask("get", "jobs/j1/applicants").summary.by_status.interview, 1);
  assert.deepEqual(MOVES.hired, ["offer"]);
  for (const from of STAGES) for (const to of MOVES[from]) assert.ok(STAGES.includes(to));
});
test("a hire passes through interview and offer, for that job alone", () => {
  const { setStage, ask, applied } = setup();
  setStage("a", "hired", "another job");
  assert.equal(applied.a[0].status, "shortlisted");
  setStage("a", "hired", "j1");
  assert.deepEqual(ask("get", "jobs/applications/candidate/a")[0].status_history.map((h: { status: string }) => h.status), ["applied", "shortlisted", "interview", "offer", "hired"]);
});
test("only people who passed and have not applied can be invited, and once", () => {
  const { ask } = setup();
  const send = () => ask("post", "jobs/j1/invitations", { candidate_ids: ["a", "b", "c"], type: "apply" }).results.map((r: { reason?: string }) => r.reason ?? "sent");
  assert.deepEqual(send(), ["already_applied", "not_certified", "sent"]);
  assert.deepEqual(send(), ["already_applied", "not_certified", "pending_invite"]);
  assert.equal(ask("get", "invitations", {}, "job=j1").summary.by_status.pending, 1);
  assert.deepEqual(ask("post", "invitations/eligibility", { candidate_ids: ["c"] }).jobs.map((j: { job_id: string }) => j.job_id), ["j1"]);
});
test("a viewer reads and cannot write; only an owner sets the test rules", () => {
  const viewer = setup("viewer");
  assert.equal(viewer.ask("get", "jobs/j1/applicants").data.length, 1);
  assert.throws(() => viewer.ask("post", "jobs/applications/h1/status", { status: "interview" }), status(403));
  assert.throws(() => setup("recruiter").ask("patch", "departments/care/settings", { pass_mark: 60 }), status(403));
  assert.equal(setup().ask("patch", "departments/care/settings", { pass_mark: 60 }).pass_mark, 60);
});
test("the candidates list filters, sorts and pages", () => {
  const { ask } = setup();
  const names = (query: string) => ask("get", "users/candidates/recent-activity", {}, query).data.map((u: { _id: string }) => u._id);
  assert.deepEqual(names("sort=best_score&order=desc"), ["a", "c", "b"]);
  assert.deepEqual(names("result=fail"), ["b"]);
  assert.deepEqual(names("status=none&sort=name&order=asc"), ["c", "b"]);
  assert.deepEqual(names("sort=best_score&order=desc&limit=1&page=2"), ["c"]);
  assert.deepEqual(names("min_score=40&max_score=80&sort=skill:t&order=desc"), ["c", "b"]);
  assert.deepEqual(names("submitted_from=2026-12-02"), []);
  assert.equal(names("submitted_from=2026-12-01&submitted_to=2026-12-01").length, 3);
});
test("a name that begins like a formula is plain text in the sheet", () => {
  assert.match(setup().csv(new URLSearchParams()), /"'=Chidi"/);
});
test("the pages offered always hold the current one", () => {
  for (const [page, pages] of [[1, 1], [1, 9], [5, 9], [9, 9]]) assert.ok(pageWindow(page, pages).includes(page));
});
