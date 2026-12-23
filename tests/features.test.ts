import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { FEATURES, SHIPPED, isOn, parseFeatures, type Feature } from "../src/app/lib/features.ts";

const ALL = Object.keys(FEATURES) as Feature[];

const shipped = [...SHIPPED].sort();

test("without VITE_FEATURES only the flags whose backend shipped are on", () => {
  assert.deepEqual(shipped, ["aiAnalysis", "aiCourseDraft", "aiQuestionDrafts", "analytics", "assessmentConfig", "auditLog", "candidatePhoneEdit", "candidateRecord", "certificates", "employees", "imageUpload", "interviews", "jobFields", "jobStats", "talentPool", "training"]);
  assert.deepEqual([...parseFeatures(undefined)].sort(), shipped);
  assert.deepEqual([...parseFeatures("")].sort(), shipped);
  assert.deepEqual([...parseFeatures(" , ,")].sort(), shipped);
  for (const off of ["payments"] as Feature[]) {
    assert.equal(parseFeatures(undefined).has(off), false, off);
  }
});

test("a comma list turns on just the flags it names, ignoring spaces and unknown names", () => {
  const on = parseFeatures(" payments ,nonsense,PAYMENTS");
  assert.deepEqual([...on].sort(), [...shipped, "payments"].sort());
});

test('"all" turns every flag on', () => {
  assert.deepEqual([...parseFeatures("all")].sort(), [...ALL].sort());
  assert.deepEqual([...parseFeatures("jobStats,all")].sort(), [...ALL].sort());
});

test("sample data turns every flag on, whatever the list says", () => {
  assert.deepEqual([...parseFeatures(undefined, true)].sort(), [...ALL].sort());
});

test("outside a Vite build only the shipped flags are on", () => {
  for (const f of ALL) assert.equal(isOn(f), SHIPPED.includes(f), f);
});

test("each unbuilt endpoint group has a flag", () => {
  const needs = Object.values(FEATURES).join(" ");
  for (const endpoint of ["interviews/", "employees/", "training/", "certificates/", "payments/", "settings/pricing", "settings/assessment-config",
    "audit-logs", "talent-pool/", "analytics/funnel", "analytics/trends", "jobs/stats", "ai/candidate-analysis", "ai/course-draft", "ai/question-drafts", "uploads/image",
    "PATCH users/candidates/:id", "users/candidates/:id/profile", "users/candidates/:id/history"]) {
    assert.ok(needs.includes(endpoint), endpoint);
  }
});

test("the sample layer is only loaded in dev, and a build with VITE_USE_MOCKS is refused", () => {
  const main = readFileSync(new URL("../src/main.tsx", import.meta.url), "utf8");
  assert.match(main, /import\.meta\.env\.DEV && import\.meta\.env\.VITE_USE_MOCKS === 'true'/);
  const vite = readFileSync(new URL("../vite.config.ts", import.meta.url), "utf8");
  assert.match(vite, /command === 'build' && \(env\.VITE_USE_MOCKS === 'true'/);
});
