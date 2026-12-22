import assert from "node:assert/strict";
import { test } from "node:test";
import { AD_DESCRIPTION, shortDescription } from "../src/app/lib/adText.ts";

test("a short description is kept as it was written", () => {
  assert.equal(shortDescription("Plan the day's deliveries and keep stock records right."), "Plan the day's deliveries and keep stock records right.");
});

test("a long one keeps its first whole sentences", () => {
  const one = "Support residents with daily care on a rota that includes some weekends.";
  const two = "Write a handover note at the end of every shift.";
  const three = "You will report to the care manager and work with four other assistants across two floors of the home.";
  assert.equal(shortDescription(`${one} ${two} ${three}`), `${one} ${two}`);
});

test("a first sentence that is too long is cut between words", () => {
  const short = shortDescription("Support residents ".repeat(30));
  assert.ok(short.length <= AD_DESCRIPTION);
  assert.match(short, /(Support|residents)…$/);
});

test("lines, bullets and spaces are run together", () => {
  assert.equal(shortDescription("  Greet visitors.\n\n- Answer the phone.\n• Keep the diary.  "), "Greet visitors. Answer the phone. Keep the diary.");
});

test("a full stop inside a figure or an address does not end a sentence", () => {
  assert.equal(shortDescription("Handle 2.5 tonnes a day with care."), "Handle 2.5 tonnes a day with care.");
});

test("nothing written gives nothing", () => {
  assert.equal(shortDescription(undefined), "");
  assert.equal(shortDescription("   "), "");
});
