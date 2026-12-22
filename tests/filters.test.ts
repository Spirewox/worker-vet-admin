import assert from "node:assert/strict";
import { test } from "node:test";
import { choicesFrom, daysWords, isBetween, isOneOf, isWithin, paysWithin, readFilters, salaryOf, spanWords, writeFilters } from "../src/app/lib/filters.ts";

const NONE = { employer: [] as string[], held: "", from: "" };
test("filters come back from the address as they went in, and the rest of it stays", () => {
  const now = { employer: ["Home, Lagos", "A & B"], held: "link", from: "" };
  const params = writeFilters(NONE, now, "stage=past&held=address&employer=Old");
  assert.equal(params.get("stage"), "past");
  assert.deepEqual(readFilters(NONE, new URLSearchParams(params.toString())), now);
  assert.equal(writeFilters(NONE, NONE, params).toString(), "stage=past");
});
test("an answer that a question does not take is ignored", () => {
  assert.deepEqual(readFilters(NONE, new URLSearchParams("held=nowhere&employer=A&employer=A&employer="), { held: ["link", "address"] }), { employer: ["A"], held: "", from: "" });
});
test("nothing chosen lets everything through; something chosen leaves out what has no value", () => {
  assert.ok(isOneOf([], undefined));
  assert.ok(isOneOf(["a", "b"], "b"));
  assert.ok(!isOneOf(["a"], undefined));
  assert.ok(isWithin(null, "", ""));
  assert.ok(!isWithin(null, "1", ""));
  assert.ok(!isBetween(undefined, "2026-01-01", ""));
});
test("both ends are included, and a range typed backwards still works", () => {
  for (const [from, to] of [["40", "80"], ["80", "40"]]) {
    assert.ok(isWithin(40, from, to) && isWithin(80, from, to));
    assert.ok(!isWithin(39.9, from, to) && !isWithin(81, from, to));
  }
  assert.ok(isWithin(0, "0", "0"));
  assert.ok(isBetween("2026-03-01", "2026-03-01", "2026-03-01"));
  assert.ok(isBetween("2026-02-10", "2026-03-01", "2026-01-01"));
  assert.ok(!isBetween("2026-03-02", "", "2026-03-01"));
  assert.ok(isWithin(7, "abc", ""), "words are not a number, so they ask for nothing");
});
test("a salary is read however it was written", () => {
  assert.deepEqual(salaryOf("₦240k - ₦280k"), [240000, 280000]);
  assert.deepEqual(salaryOf("240 - 280k"), [240000, 280000]);
  assert.deepEqual(salaryOf("₦1.2m"), [1200000, 1200000]);
  assert.deepEqual(salaryOf("₦240,000 to ₦1m"), [240000, 1000000]);
  assert.deepEqual(salaryOf("240000 - 280000"), [240000, 280000]);
  assert.equal(salaryOf("Negotiable"), null);
  assert.equal(salaryOf(undefined), null);
});
test("a job fits when any part of its salary does", () => {
  assert.ok(paysWithin("₦240k - ₦280k", "270,000", ""));
  assert.ok(paysWithin("₦240k - ₦280k", "", "240000"));
  assert.ok(!paysWithin("₦240k - ₦280k", "281000", ""));
  assert.ok(!paysWithin("Negotiable", "1", ""));
  assert.ok(paysWithin("Negotiable", "", ""));
});
test("ranges are said in words", () => {
  assert.equal(spanWords("40", "", (n) => `${n}%`), "40% or more");
  assert.equal(spanWords("80", "40"), "40 to 80");
  assert.equal(spanWords("", "0"), "0 or less");
  assert.equal(spanWords("", ""), null);
  assert.equal(daysWords("", "2026-01-02", (d) => d), "until 2026-01-02");
  assert.equal(daysWords("2026-01-02", "2026-01-02", (d) => d), "2026-01-02");
});
test("choices are listed once, in order", () => {
  assert.deepEqual(choicesFrom(["Lagos", " Abuja", "Lagos ", "", null]).map((c) => c.value), ["Abuja", "Lagos"]);
});
