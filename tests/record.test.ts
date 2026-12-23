import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { mergeFacts } from "../src/app/lib/candidateProfile.ts";

test("the sign-up facts come from the row or the profile, whichever has each", () => {
  // Opened from the talent pool: the row has none, the profile response has them.
  assert.deepEqual(mergeFacts({}, { location: "Ikeja, Lagos", years_experience: 0, highest_education: "ond", availability: "two_weeks", expected_salary: 250000, linkedin: "https://linkedin.com/in/x" }), {
    location: "Ikeja, Lagos", years_experience: 0, highest_education: "ond", availability: "two_weeks", expected_salary: 250000, linkedin_url: "https://linkedin.com/in/x",
  });
  // Opened from the candidate table: the row wins, empty strings never hide the other.
  assert.deepEqual(mergeFacts({ location: "Abuja", years_experience: null, linkedin_url: "" }, { location: "", years_experience: 3, linkedin: "https://linkedin.com/in/y" }), {
    location: "Abuja", years_experience: 3, highest_education: null, availability: null, expected_salary: null, linkedin_url: "https://linkedin.com/in/y",
  });
  assert.deepEqual(mergeFacts({}, null), { location: null, years_experience: null, highest_education: null, availability: null, expected_salary: null, linkedin_url: null });
});

test("the shortlist star says whether it is pressed", () => {
  const src = readFileSync(new URL("../src/app/components/admin/TalentPool.tsx", import.meta.url), "utf8");
  const button = src.slice(src.indexOf("const ShortlistButton"), src.indexOf("const ShortlistButton") + 700);
  assert.match(button, /aria-pressed=\{!!t\.shortlisted\}/);
});
