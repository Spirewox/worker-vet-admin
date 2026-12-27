import assert from "node:assert/strict";
import { test } from "node:test";
import { shortDescription } from "../src/app/lib/adText.ts";
import { plainJobText } from "../src/app/lib/jobText.ts";
import { salaryText, salaryToSave } from "../src/app/lib/salary.ts";

test("one figure, an unfinished range and a missing hyphen never save NaN", () => {
  assert.equal(salaryToSave("50000"), "₦50k");
  assert.equal(salaryToSave("50000 -"), "₦50k");
  assert.equal(salaryToSave("- 80000"), "₦80k");
  assert.equal(salaryToSave("50000 80000"), "₦50k - ₦80k");
  assert.equal(salaryToSave("50000 - 80000"), "₦50k - ₦80k");
});

test("saving a job again leaves a good salary alone and mends a broken one", () => {
  assert.equal(salaryToSave("₦130k - ₦300k"), "₦130k - ₦300k");
  assert.equal(salaryToSave("₦50k - ₦NaNk"), "₦50k");
  assert.equal(salaryToSave("₦NaNk"), "");
  assert.equal(salaryToSave("Negotiable"), "Negotiable");
  assert.equal(salaryToSave(undefined), "");
  assert.equal(salaryToSave("-"), "");
});

test("figures are not rounded away", () => {
  assert.equal(salaryToSave("52500 - 1500000"), "₦52.5k - ₦1500k");
  assert.equal(salaryToSave("800"), "₦800");
});

test("a broken saved salary shows its good end", () => {
  assert.equal(salaryText("₦50k - ₦NaNk"), "₦50k");
  assert.equal(salaryText("₦80k - ₦100k"), "₦80k - ₦100k");
});

test("ads and cards show no marks", () => {
  assert.equal(shortDescription("A trustworthy **Sales Officer**.\n* Ride the bike."), "A trustworthy Sales Officer. Ride the bike.");
  assert.equal(plainJobText("A *Royalty Analyst*\n* Review"), "A Royalty Analyst\n• Review");
});
