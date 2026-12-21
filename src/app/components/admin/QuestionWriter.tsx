import { useEffect, useRef, useState } from "react";
import { toast } from "react-toastify";
import { ArrowLeft, Check, Clock, Plus, Trash2 } from "../brand/icons";
import { Dropdown } from "../brand/Dropdown";
import { Tip } from "../brand/Tip";
import { useConfirm } from "../brand/Confirm";
import { Button } from "../ui/button";
import { Card } from "../ui/card";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Textarea } from "../ui/textarea";
import { axiosPatch, axiosPost } from "../../lib/api";
import type { Question } from "../../interface/question.interface";
import type { Department, Skill } from "../../interface/settings.interface";

const LETTERS = ["A", "B", "C", "D", "E", "F"];
const SECONDS = { least: 10, most: 300 };

interface Draft {
  department: string;
  skill: string;
  scenario: string;
  text: string;
  seconds: string;
  /** `key` keeps an answer's field in place while others are added or removed. */
  options: { key: number; _id?: string; content: string }[];
  right?: number;
}

let keys = 0;
const option = (content = "", _id?: string) => ({ key: ++keys, _id, content });
const blank = (department = "", skill = "", seconds = "30"): Draft => ({ department, skill, scenario: "", text: "", seconds, options: [option(), option()] });

const from = (q: Question, department = q.department): Draft => {
  const options = (q.options ?? []).map((o) => option(o.content, o._id));
  const right = options.find((o) => o._id && o._id === q.correct_option_id) ?? options[q.correct_option_index ?? -1];
  return {
    department,
    skill: typeof q.skill_category === "string" ? q.skill_category : q.skill_category?._id ?? "",
    scenario: q.scenario ?? "",
    text: q.question_text,
    seconds: String(q.time_seconds ?? 30),
    options,
    right: right?.key,
  };
};

const words = (d: Draft) => JSON.stringify([d.department, d.skill, d.scenario, d.text, d.seconds, d.options.map((o) => o.content), d.options.findIndex((o) => o.key === d.right)]);

type Problems = Partial<Record<"department" | "skill" | "scenario" | "text" | "seconds" | "options", string>>;
const check = (d: Draft): Problems => {
  const p: Problems = {};
  const seconds = Number(d.seconds);
  const answers = d.options.map((o) => o.content.trim().toLowerCase());
  if (!d.department) p.department = "Choose the department it is for.";
  if (!d.skill) p.skill = "Choose the trait it tests.";
  if (!d.scenario.trim()) p.scenario = "Describe the situation.";
  if (!d.text.trim()) p.text = "Write the question.";
  if (!Number.isInteger(seconds) || seconds < SECONDS.least || seconds > SECONDS.most) p.seconds = `Use a whole number from ${SECONDS.least} to ${SECONDS.most}.`;
  if (answers.some((a) => !a)) p.options = answers.length > 2 ? "Fill in each answer, or remove the empty ones." : "Fill in both answers.";
  else if (new Set(answers).size < answers.length) p.options = "Two answers are the same. Change one.";
  else if (d.right === undefined) p.options = "Mark the right answer.";
  return p;
};

/** Writes one question by hand, or edits one, beside the card the candidate will see. */
export const QuestionWriter = ({ question, department, departments, skills, onClose, onSaved }: {
  /** The question to edit. Without it, a new one is written. */
  question?: Question;
  /** The department to start in. */
  department?: string;
  departments: Department[];
  skills: Skill[];
  onClose: () => void;
  onSaved: () => void;
}) => {
  const confirm = useConfirm();
  const [draft, setDraft] = useState<Draft>(() => (question ? from(question, department) : blank(department)));
  const [start, setStart] = useState(() => words(draft));
  const [tried, setTried] = useState(false);
  const [saving, setSaving] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const dirty = words(draft) !== start;
  const problems = tried ? check(draft) : {};
  const set = (change: Partial<Draft>) => setDraft((d) => ({ ...d, ...change }));

  useEffect(() => { window.scrollTo({ top: 0 }); }, []);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const leave = async () => {
    if (dirty && !(await confirm({ title: "Leave without saving?", body: "What you wrote here is lost.", yes: "Leave", no: "Keep writing" }))) return;
    onClose();
  };

  const save = async (another: boolean) => {
    setTried(true);
    if (Object.keys(check(draft)).length) {
      requestAnimationFrame(() => form.current?.querySelector<HTMLElement>('[data-problem] :is(input, textarea, button)')?.focus());
      return;
    }
    const at = draft.options.findIndex((o) => o.key === draft.right);
    const body: Question = {
      department: draft.department,
      skill_category: draft.skill,
      scenario: draft.scenario.trim(),
      question_text: draft.text.trim(),
      time_seconds: Number(draft.seconds),
      options: draft.options.map(({ _id, content }) => ({ ...(_id ? { _id } : {}), content: content.trim() })),
      correct_option_index: at,
      ...(draft.options[at]._id ? { correct_option_id: draft.options[at]._id } : {}),
    };
    setSaving(true);
    try {
      if (question?._id) await axiosPatch(`questions/${question._id}`, { ...body, _id: question._id }, true);
      else await axiosPost("question", body, true);
      toast.success(question ? "Changes saved." : "Question added to the bank.");
      onSaved();
      if (!another) return onClose();
      // The next one is most often for the same department and trait.
      const next = blank(draft.department, draft.skill, draft.seconds);
      setDraft(next);
      setStart(words(next));
      setTried(false);
      window.scrollTo({ top: 0, behavior: "smooth" });
      form.current?.querySelector("textarea")?.focus({ preventScroll: true });
    } catch (e) {
      toast.error(e instanceof Error && e.message ? e.message : "The question was not saved. Try again.");
    } finally {
      setSaving(false);
    }
  };

  const remove = (key: number) => setDraft((d) => ({ ...d, options: d.options.filter((o) => o.key !== key), right: d.right === key ? undefined : d.right }));
  const trait = skills.find((k) => k._id === draft.skill)?.skill_name;

  return (
    <div className="space-y-6">
      <div>
        <button type="button" onClick={leave} className="flex items-center gap-2 min-h-11 font-semibold text-muted-foreground hover:text-foreground"><ArrowLeft className="w-4 h-4" /> Back to questions</button>
        <h1 className="font-display font-extrabold text-h2 tracking-display leading-display mt-1">{question ? "Edit the question." : "New question."}</h1>
      </div>

      <div className="grid gap-6 items-start xl:grid-cols-[minmax(0,1fr)_400px]">
        <Card className="p-6 md:p-8">
          <form ref={form} noValidate className="space-y-6" onSubmit={(e) => { e.preventDefault(); save(false); }}>
            <div className="grid gap-6 md:grid-cols-2">
              <Field label="Department" id="q-department" problem={problems.department}>
                <Dropdown id="q-department" placeholder="Choose a department" value={draft.department} onChange={(department) => set({ department })}
                  options={departments.map((d) => ({ value: d._id, label: d.department_name }))} />
              </Field>
              <Field label="Trait" id="q-trait" problem={problems.skill}>
                <Dropdown id="q-trait" placeholder="Choose a trait" value={draft.skill} onChange={(skill) => set({ skill })}
                  options={skills.map((k) => ({ value: k._id, label: k.skill_name }))} />
              </Field>
            </div>

            <Field label="Scenario" id="q-scenario" hint="What is happening, and who is involved." problem={problems.scenario}>
              <Textarea id="q-scenario" className="min-h-24" value={draft.scenario} aria-invalid={!!problems.scenario} aria-describedby="q-scenario-note" onChange={(e) => set({ scenario: e.target.value })} />
            </Field>

            <Field label="Question" id="q-text" problem={problems.text}>
              <Input id="q-text" value={draft.text} placeholder="What should you do first?" aria-invalid={!!problems.text} aria-describedby="q-text-note" onChange={(e) => set({ text: e.target.value })} />
            </Field>

            <fieldset className="space-y-3" data-problem={problems.options ? "" : undefined}>
              <legend className="text-sm font-medium">Answers</legend>
              <p className="text-sm text-muted-foreground">Two to six. Tick the right one.</p>
              {draft.options.map((o, i) => {
                const right = o.key === draft.right;
                return (
                  <div key={o.key} className="flex items-center gap-2">
                    <Tip text={right ? "The right answer" : "Mark as right"}>
                      <button type="button" className="wv-toggle" aria-pressed={right} aria-label={`Answer ${LETTERS[i]} is right`} onClick={() => set({ right: o.key })}>
                        {right ? <Check className="w-5 h-5" /> : <span className="font-semibold text-sm">{LETTERS[i]}</span>}
                      </button>
                    </Tip>
                    <Input value={o.content} aria-label={`Answer ${LETTERS[i]}`} placeholder={`Answer ${LETTERS[i]}`} aria-invalid={!!problems.options && !o.content.trim()}
                      onChange={(e) => setDraft((d) => ({ ...d, options: d.options.map((x) => (x.key === o.key ? { ...x, content: e.target.value } : x)) }))} />
                    {draft.options.length > 2 && (
                      <Button type="button" size="icon" variant="ghost" className="size-11 shrink-0" aria-label={`Remove answer ${LETTERS[i]}`} onClick={() => remove(o.key)}><Trash2 className="w-4 h-4" /></Button>
                    )}
                  </div>
                );
              })}
              {problems.options && <p role="alert" className="text-sm text-destructive">{problems.options}</p>}
              {draft.options.length < LETTERS.length && (
                <Button type="button" variant="outline" size="sm" onClick={() => set({ options: [...draft.options, option()] })}><Plus className="w-4 h-4" /> Add an answer</Button>
              )}
            </fieldset>

            <Field label="Time limit in seconds" id="q-seconds" problem={problems.seconds}>
              <Input id="q-seconds" type="number" inputMode="numeric" className="max-w-32" min={SECONDS.least} max={SECONDS.most} value={draft.seconds} aria-invalid={!!problems.seconds} aria-describedby="q-seconds-note" onChange={(e) => set({ seconds: e.target.value })} />
            </Field>

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3 border-t border-border pt-6">
              <Button type="button" variant="ghost" disabled={saving} onClick={leave}>Cancel</Button>
              {!question && <Button type="button" variant="outline" disabled={saving} onClick={() => save(true)}>Save and write another</Button>}
              <Button type="submit" disabled={saving}>{saving ? "Saving" : question ? "Save changes" : "Save the question"}</Button>
            </div>
          </form>
        </Card>

        <section aria-label="What the candidate sees" className="space-y-3 xl:sticky xl:top-6">
          <p className="wv-label">What the candidate sees</p>
          <Card className="p-6 gap-0">
            <div className="flex items-center justify-between gap-3 mb-5">
              <span className="font-semibold">{trait ?? <span className="text-muted-foreground font-normal">Trait</span>}</span>
              <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground tabular-nums"><Clock className="w-4 h-4" /> {draft.seconds || "0"} seconds</span>
            </div>
            <p className={`rounded-control bg-accent px-4 py-3 mb-4 break-words whitespace-pre-line ${draft.scenario ? "text-foreground-secondary" : "text-muted-foreground"}`}>{draft.scenario || "The scenario."}</p>
            <p className={`font-display font-extrabold text-h4 tracking-display leading-tight mb-4 break-words ${draft.text ? "" : "text-muted-foreground"}`}>{draft.text || "The question."}</p>
            <ul className="space-y-2">
              {draft.options.map((o, i) => (
                <li key={o.key} className="flex items-center gap-3 min-h-14 rounded-control border border-(--wv-border-control) px-4 py-3">
                  <span className="wv-option__key">{LETTERS[i]}</span>
                  <span className={`min-w-0 break-words ${o.content ? "" : "text-muted-foreground"}`}>{o.content || "An answer"}</span>
                </li>
              ))}
            </ul>
          </Card>
          <p className="text-sm text-muted-foreground">The right answer is never shown during the test.</p>
        </section>
      </div>
    </div>
  );
};

const Field = ({ label, id, hint, problem, children }: { label: string; id: string; hint?: string; problem?: string; children: React.ReactNode }) => (
  <div className="space-y-2" data-problem={problem ? "" : undefined}>
    <Label htmlFor={id}>{label}</Label>
    {children}
    {(problem || hint) && <p id={`${id}-note`} role={problem ? "alert" : undefined} className={`text-sm ${problem ? "text-destructive" : "text-muted-foreground"}`}>{problem || hint}</p>}
  </div>
);
