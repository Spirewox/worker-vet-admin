import assert from "node:assert/strict";
import { test } from "node:test";
import type { Employee, Interview } from "../src/app/interface/hiring.interface";
import { hiringCounts, interviewEnds, testAgainstWork, traitsAtWork, waitingOn, waysOfLeaving } from "../src/app/lib/hiringStats.ts";

const now = new Date(2027, 0, 20, 12).getTime();
const at = (days: number) => new Date(now + days * 86_400_000).toISOString();
const interview = (who: string, days: number, more: object = {}) =>
  ({ _id: `${who}${days}`, candidate: { _id: who, full_name: who, email: "", phone: "0803 000 0001" }, starts_at: at(days), minutes: 30, held: "link", place: "https://a.com/x", reply: "waiting", status: "scheduled", contacts: [], ...more }) as unknown as Interview;
const done = (who: string, days: number, decision: string) => interview(who, days, { status: "done", outcome: { decision } });
const employee = (who: string, started: string, test: [string, number | null][], ratings: [string, number][], more: object = {}, entries: object[] = []) =>
  ({ _id: who, candidate: { _id: who, full_name: who, email: "" }, started_on: started, test: test.map(([trait, percentage]) => ({ trait, percentage })),
    entries: [...entries, ...(ratings.length ? [{ kind: "review", on: "2027-01-10", ratings: ratings.map(([trait, rating]) => ({ trait, rating, example: "" })) }] : []), { kind: "hired", on: started, at: `${started}T09:00:00.000Z` }], ...more }) as unknown as Employee;

test("only what someone can act on is waiting", () => {
  const got = waitingOn([
    interview("a", -1), interview("b", 1, { reply: "other_time" }), interview("c", 2, { place: "" }),
    interview("d", 2, { candidate: { _id: "d", phone: "" } }), interview("d", 3, { candidate: { _id: "d", phone: "0803" } }),
    interview("e", 2, { held: "address", place: "" }), interview("f", 1, { status: "cancelled", place: "" }), done("g", -3, "undecided"),
  ], [], now);
  assert.deepEqual(got, { outcome: 1, otherTime: 1, noLink: 1, noPhone: 1, undecided: 1, toHire: 0, toRate: 0 });
});
test("a hire waits until its own record is made, not an older one", () => {
  const i = done("a", -5, "hire");
  assert.equal(waitingOn([i], [], now).toHire, 1);
  assert.equal(waitingOn([i], [employee("a", "2025-01-01", [], [])], now).toHire, 1);
  assert.equal(waitingOn([i], [employee("a", "2027-01-18", [], [])], now).toHire, 0);
});
test("a rating is due after 90 days, and never for someone who left", () => {
  assert.equal(waitingOn([], [employee("a", "2026-09-01", [], []), employee("b", "2026-12-20", [], []), employee("c", "2025-01-01", [], [["Trust", 4]]), employee("d", "2025-01-01", [], [], { ended_on: "2026-01-01" })], now).toRate, 1);
});
test("the dates include their first and last day", () => {
  const dates = { from: "2027-01-10", to: "2027-01-20" };
  const c = hiringCounts([done("a", 0, "hire"), done("a", -10, "second"), done("b", -11, "hire"), interview("c", -1, { status: "missed" }), interview("d", -1, { status: "cancelled" })],
    [employee("x", "2027-01-10", [], []), employee("y", "2027-01-20", [], [], { ended_on: "2027-01-20" }), employee("z", "2027-01-09", [], [])], dates);
  assert.deepEqual(c, { held: 2, missed: 1, came: 67, interviewed: 1, hired: 2, working: 1, left: 1 });
});
test("nobody expected is not a zero share", () => { assert.equal(hiringCounts([], [], {}).came, null); });
test("every ending is counted once and cancelled ones are left out", () => {
  const ends = interviewEnds([done("a", -1, "hire"), done("b", -1, "reject"), interview("c", -1, { status: "missed" }), interview("d", -1, { status: "cancelled" }), interview("e", 1)], {});
  assert.equal(ends.reduce((n, e) => n + e.value, 0), 3);
  assert.deepEqual(interviewEnds([interview("e", 1)], {}), []);
});
test("test scores are set beside ratings, trait by trait, leavers included", () => {
  const got = testAgainstWork([
    employee("a", "2026-01-01", [["Trust", 80], ["Ethics", 79], ["Integrity", null]], [["trust", 5], ["Ethics", 4], ["Integrity", 1]]),
    employee("b", "2026-01-01", [["Trust", 69]], [["Trust", 2]], { ended_on: "2026-12-01" }),
    employee("c", "2026-01-01", [["Trust", 90]], []),
  ]);
  assert.equal(got.people, 2);
  assert.deepEqual(got.bands.map((b) => [b.value, b.ratings]), [[5, 1], [4, 1], [2, 1]]);
});
test("a score between two bands still falls in one", () => {
  assert.equal(testAgainstWork([employee("a", "2026-01-01", [["Trust", 79.5]], [["Trust", 3]])]).bands[0].label, "Scored 70% to 79%");
});
test("traits at work are averaged over people, best first", () => {
  assert.deepEqual(traitsAtWork([employee("a", "2026-01-01", [], [["Trust", 4], ["Ethics", 2]]), employee("b", "2026-01-01", [], [["Trust", 5]])]),
    [{ label: "Trust", value: 4.5, people: 2 }, { label: "Ethics", value: 2, people: 1 }]);
});
test("without the way someone left, nothing is shown", () => {
  const left = (way?: string) => employee("a", "2026-01-01", [], [], { ended_on: "2026-12-01" }, [{ kind: "left", on: "2026-12-01", ...(way ? { way } : {}) }]);
  assert.deepEqual(waysOfLeaving([left()], {}), []);
  assert.equal(waysOfLeaving([left("resigned"), left("dismissed")], {}).reduce((n, w) => n + w.value, 0), 2);
});
