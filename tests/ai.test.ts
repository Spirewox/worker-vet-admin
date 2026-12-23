// Spec 7 S5: the AI runs in worker-vet-be. The admin app never calls an AI service itself, holds no
// AI key or SDK, and only shows AI actions to admins the server lets run them.
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const AI_HOSTS = /api\.anthropic\.com|generativelanguage\.googleapis\.com|api\.openai\.com/;

test("the dev-only AI plugin is gone and no AI SDK is a dependency", () => {
  assert.equal(existsSync(new URL("../server", import.meta.url)), false);
  assert.doesNotMatch(read("vite.config.ts"), /server\/|localAi|VITE_AI_LOCAL/);
  assert.doesNotMatch(read("package.json"), /@anthropic-ai|openai|@google\/gen/);
  assert.doesNotMatch(read("src/app/lib/mockApi.ts"), /__ai|VITE_AI_LOCAL|fetch\(/);
});

test("no source file talks to an AI service or names an AI key", () => {
  const files: string[] = [];
  const walk = (dir: URL) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const next = new URL(`${e.name}${e.isDirectory() ? "/" : ""}`, dir);
      if (e.isDirectory()) walk(next);
      else if (/\.(ts|tsx)$/.test(e.name)) files.push(readFileSync(next, "utf8"));
    }
  };
  walk(new URL("../src/", import.meta.url));
  for (const f of files) {
    assert.doesNotMatch(f, AI_HOSTS);
    assert.doesNotMatch(f, /(GEMINI|OPENAI|ANTHROPIC)_API_KEY/);
  }
});

test("a built app holds no AI address (when dist exists)", () => {
  const dir = new URL("../dist/assets/", import.meta.url);
  if (!existsSync(dir)) return;
  for (const name of readdirSync(dir).filter((n) => n.endsWith(".js"))) assert.doesNotMatch(readFileSync(new URL(name, dir), "utf8"), AI_HOSTS, name);
});

test("only recruiters and owners see the buttons that run an analysis", () => {
  const record = read("src/app/components/admin/CandidateRecord.tsx");
  assert.match(record, /const \{ canManageHiring: canRun \} = useAdminPermissions\(\);/);
  assert.match(record, /\{canRun \? <Button variant="outline" onClick=\{\(\) => write\.mutate\(\)\}>Analyse this candidate<\/Button>/);
  assert.match(record, /\{canRun && \(\s*<div className="border-t border-border pt-5 space-y-3">\s*\{failed\}\s*<Button variant="outline" onClick=\{\(\) => write\.mutate\(\)\}><RotateCcw/);
});

test("AI question drafts sit behind the owner-only bank controls and their flag", () => {
  const bank = read("src/app/components/admin/QuestionsModule.tsx");
  assert.match(bank, /\{drafting && canEdit && isOn\("aiQuestionDrafts"\) && \(/);
  const drafts = read("src/app/components/admin/AiQuestionDrafts.tsx");
  assert.match(drafts, /ai\/question-drafts\/\$\{id\}\/approve/);
  assert.doesNotMatch(drafts, /axiosPost\("questions"/);
});

test("the AI settings card never shows or sends a key", () => {
  const card = read("src/app/components/admin/AiSettingsCard.tsx");
  assert.match(card, /axiosPatch\("settings\/ai", \{ provider \}/);
  assert.doesNotMatch(card, /api_?key|apiKey|type="password"/i);
  const settings = read("src/app/components/admin/SettingsModule.tsx");
  // Inside the owner-only part of Settings (canEdit = canManageQuestionBank, owners only).
  const owner = settings.slice(settings.indexOf("{canEdit && <>"), settings.indexOf("</>}"));
  assert.ok(owner.includes("<AiSettingsCard />"), "the AI card is in the owner-only block");
});

test("a course draft uses the lesson the server built, in the editor's format", () => {
  const editor = read("src/app/components/admin/CourseEditor.tsx");
  assert.match(editor, /"content" in m && m\.content \? \(m\.content as ReturnType<typeof lessonFromBlocks>\) : lessonFromBlocks\(m\.blocks\)/);
});
