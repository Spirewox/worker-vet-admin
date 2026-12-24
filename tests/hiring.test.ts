import assert from "node:assert/strict";
import { test } from "node:test";
import { atWork, changeOf, interviewLink, invitation, mapUrl, overall, stageOf, whatsAppUrl } from "../src/app/lib/hiring.ts";
import { fullPhone } from "../src/app/lib/phone.ts";

test("a local number gains the country code", () => {
  assert.equal(fullPhone("0803 000 0001"), "2348030000001");
  assert.equal(fullPhone("803 000 0001"), "2348030000001");
  assert.equal(fullPhone("+234 803 000 0001"), "2348030000001");
  assert.equal(fullPhone("+234 (0) 803 000 0001"), "2348030000001");
  assert.equal(fullPhone("00234 803 000 0001"), "2348030000001");
  assert.equal(fullPhone("+44 7700 900123"), "447700900123");
});
test("a number that is not whole opens nobody's chat", () => {
  for (const bad of ["", undefined, "+234 801", "0803", "0803 000 00012", "call reception", "0803 000 0001 / 0803 000 0002"]) {
    assert.equal(fullPhone(bad), null, String(bad));
    assert.equal(whatsAppUrl(bad, "Hello"), null);
  }
});
test("the WhatsApp message keeps its lines", () => {
  assert.equal(whatsAppUrl("08030000001", "Hello Ada,\nTen & half"), "https://wa.me/2348030000001?text=Hello%20Ada%2C%0ATen%20%26%20half");
});
test("a link is accepted with or without https", () => {
  assert.equal(interviewLink(" meet.google.com/abc-defg-hij "), "https://meet.google.com/abc-defg-hij");
  assert.equal(interviewLink("https://zoom.us/j/1?pwd=x"), "https://zoom.us/j/1?pwd=x");
  for (const bad of ["", "javascript:alert(1)", "the usual room", "zoom", "ftp://a.com/x", "https://user@evil.com/x"]) assert.equal(interviewLink(bad), null, bad);
});

const base = { candidate: { full_name: "Ada Obi" }, job: { job_title: "Care assistant", employer_name: "Sample Home" }, starts_at: new Date(2027, 0, 4, 10, 0).toISOString(), minutes: 30, held: "link" as const, place: "https://meet.google.com/abc", interviewer: "Tunde Bako", call_number: "0800 000 0000" };
test("the invitation says when, where and whom to call", () => {
  const m = invitation(base).body;
  for (const part of ["Hello Ada,", "Care assistant at Sample Home", "Monday, 4 January 2027", "10:00", "https://meet.google.com/abc", "Tunde Bako", "0800 000 0000"]) assert.ok(m.includes(part), part);
});
test("without a link it promises one, and never shows an empty line for it", () => {
  const m = invitation({ ...base, place: "" }).body;
  assert.match(m, /will send you the link/i);
  assert.doesNotMatch(m, /Link:\s*$/m);
});
test("moved and link-added emails say what changed", () => {
  assert.match(invitation(base, "moved").subject, /new time/i);
  assert.match(invitation(base, "link").subject, /link/i);
  assert.match(invitation(base, "cancelled").body, /cancelled/i);
  assert.doesNotMatch(invitation(base, "cancelled").body, /meet\.google/);
});
const inPerson = { ...base, held: "address" as const, place: "1 Sample Street, Ikeja, Lagos" };
test("an interview in person gives the address, and never speaks of a link", () => {
  const m = invitation(inPerson).body;
  assert.match(m, /in person/);
  assert.match(m, /^Address: 1 Sample Street, Ikeja, Lagos$/m);
  assert.doesNotMatch(m, /link/i);
  assert.doesNotMatch(invitation(base).body, /in person/);
});
test("a changed place is told as a change, not as a first invitation", () => {
  const was = { starts_at: base.starts_at, held: base.held, place: base.place };
  assert.equal(changeOf(was, was), "invite");
  assert.equal(changeOf(was, { ...was, held: "address", place: "1 Sample Street" }), "place");
  assert.equal(changeOf({ ...was, held: "address", place: "1 Sample Street" }, { ...was, held: "address", place: "2 Sample Street" }), "place");
  assert.equal(changeOf({ ...was, held: "address", place: "1 Sample Street" }, { ...was, held: "address", place: " 1 Sample Street " }), "invite");
  assert.equal(changeOf({ ...was, place: "" }, was), "link");
  assert.equal(changeOf(was, { ...was, starts_at: "2027-01-05T10:00:00.000Z" }), "moved");
  assert.equal(changeOf(was, { held: "address", place: "1 Sample Street", starts_at: "2027-01-05T10:00:00.000Z" }), "both");
  assert.match(invitation(inPerson, "place").body, /will now be held in person/);
  assert.match(invitation(base, "place").body, /will now be held online/);
  assert.match(invitation(inPerson, "both").subject, /New time and place/);
});
test("an address opens on the map, whatever is typed in it", () => {
  assert.equal(mapUrl("1 Sample Street,\n Ikeja & Lagos"), "https://www.google.com/maps/search/?api=1&query=1%20Sample%20Street%2C%20Ikeja%20%26%20Lagos");
});
test("someone we cannot call is asked for a number, and nobody else is", () => {
  const ask = (phone?: string, more = {}, about: "invite" | "cancelled" = "invite") =>
    invitation({ ...base, sign_in: "https://site.example/login", ...more, candidate: { full_name: "Ada Obi", phone } }, about).body;
  for (const none of [undefined, "", "  "]) assert.match(ask(none), /do not have a phone number for you\. Sign in at https:\/\/site\.example\/login and add it, or call 0800 000 0000/);
  assert.match(ask("0803 000"), /is not whole\. Sign in at \S+ and correct it/);
  assert.match(ask("", { call_number: "" }), /or send it in a reply to this message/);
  assert.doesNotMatch(ask("0803 000 0001"), /phone number/);
  assert.doesNotMatch(ask("", {}, "cancelled"), /phone number/);
});
test("a passed interview with nothing recorded waits for its outcome", () => {
  const now = new Date(base.starts_at).getTime();
  const i = { starts_at: base.starts_at, minutes: 30, status: "scheduled" as const };
  assert.equal(stageOf(i, now - 1), "coming");
  assert.equal(stageOf(i, now + 29 * 60_000), "coming");
  assert.equal(stageOf(i, now + 31 * 60_000), "waiting");
  assert.equal(stageOf({ ...i, status: "cancelled" }, now - 1), "past");
});

const review = (on: string, ...r: [string, number][]) => ({ kind: "review" as const, on, ratings: r.map(([trait, rating]) => ({ trait, rating, example: "Seen" })) });
test("each trait shows its latest rating and the one before", () => {
  const got = atWork([review("2026-03-01", ["Trust", 2], ["Ethics", 5]), review("2026-09-01", ["trust", 4])] as never);
  assert.deepEqual(got.get("trust"), { rating: 4, before: 2 });
  assert.deepEqual(got.get("ethics"), { rating: 5, before: undefined });
  assert.equal(overall(got), 4.5);
});
test("nobody rated is not a zero", () => { assert.equal(overall(atWork([])), null); });

test("old 0803… and new +234… records call and message the same number (spec 7 S6 phone rule)", () => {
  assert.equal(fullPhone("08030000001"), fullPhone("+2348030000001"));
  assert.equal(whatsAppUrl("08030000001", "Hi"), whatsAppUrl("+2348030000001", "Hi"));
});
