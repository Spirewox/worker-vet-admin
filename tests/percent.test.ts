import assert from "node:assert/strict";
import { test } from "node:test";
import { formatPercent, roundPercent } from "../src/app/lib/percent.ts";

test("raw attempt floats are rounded to one decimal, with no trailing .0", () => {
  assert.equal(formatPercent(55.00000000000001), "55%");
  assert.equal(formatPercent((11 / 20) * 100), "55%");
  assert.equal(formatPercent((2 / 3) * 100), "66.7%");
  assert.equal(formatPercent(99.95), "100%");
  assert.equal(formatPercent(0), "0%");
  assert.equal(formatPercent(-0.01), "0%");
});

test("whole numbers when asked", () => {
  assert.equal(formatPercent(66.66, 0), "67%");
  assert.equal(formatPercent(80, 0), "80%");
});

test("unknown values read as a dash", () => {
  for (const v of [null, undefined, "", NaN, Infinity, "abc"]) assert.equal(formatPercent(v as never), "—");
  assert.equal(roundPercent(null), null);
});

test("numbers sent as strings are read", () => {
  assert.equal(formatPercent("72.456"), "72.5%");
});

test("every score on screen goes through the shared formatter", async () => {
  const { readFileSync, readdirSync } = await import("node:fs");
  const { join } = await import("node:path");
  const { fileURLToPath } = await import("node:url");
  const dir = fileURLToPath(new URL("../src/app/components/admin/", import.meta.url));
  const files = readdirSync(dir, { recursive: true }).filter((f) => String(f).endsWith(".tsx")).map(String);
  // A data value glued to "%" by hand, e.g. `${r.percentage}%` or {d.score}%.
  const raw = /\$\{[^}]*\b(percentage|score|avg_score|pass_rate|passRate|percent_correct)\b[^}]*\}%|\{[\w.?]*\b(percentage|score|avg_score|pass_rate)\}%/;
  const found = files.filter((f) => raw.test(readFileSync(join(dir, f), "utf8")));
  assert.deepEqual(found, []);
});
