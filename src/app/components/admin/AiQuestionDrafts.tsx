import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "react-toastify";
import { Assist, Check, Clock, Trash2 } from "../brand/icons";
import { Dropdown } from "../brand/Dropdown";
import { Loader } from "../brand/Loader";
import { useConfirm } from "../brand/Confirm";
import { Button } from "../ui/button";
import { Card } from "../ui/card";
import { Textarea } from "../ui/textarea";
import { axiosDelete, axiosGet, axiosPost } from "../../lib/api";
import type { QuestionDraft, QuestionDraftsWritten } from "../../interface/ai.interface";
import type { Skill } from "../../interface/settings.interface";
import { Choice, Field } from "./Form";

const LETTERS = ["A", "B", "C", "D", "E", "F"];
const COUNTS = ["3", "5", "8"] as const;

/**
 * AI question drafts for one department (spec 7 S5, owner only). The AI writes scenario questions
 * in the bank's format; they wait here as drafts until an owner adds each one to the bank or
 * discards it. Candidates never see a draft.
 */
export const AiQuestionDrafts = ({ department, departmentName, skills, onAdded }: { department: string; departmentName: string; skills: Skill[]; onAdded: () => void }) => {
  const cache = useQueryClient();
  const confirm = useConfirm();
  const key = ["ai-question-drafts", department];
  const drafts = useQuery({
    queryKey: key,
    queryFn: async () => ((await axiosGet(`ai/question-drafts?department=${department}`, true)) as { data: QuestionDraft[] }).data,
    retry: false,
  });
  const [skill, setSkill] = useState("");
  const [count, setCount] = useState<(typeof COUNTS)[number]>("5");
  const [notes, setNotes] = useState("");
  const [problem, setProblem] = useState("");

  const write = useMutation({
    mutationFn: async () => (await axiosPost("ai/question-drafts", { department, skill, count: Number(count), notes: notes.trim() || undefined }, true)) as QuestionDraftsWritten,
    onSuccess: (r) => {
      cache.invalidateQueries({ queryKey: key });
      const skipped = r.duplicates_skipped ? ` ${r.duplicates_skipped} left out as too like questions you have.` : "";
      toast.success(`${r.data.length} draft${r.data.length === 1 ? "" : "s"} written.${skipped}`);
    },
  });
  const approve = useMutation({
    mutationFn: async (id: string) => axiosPost(`ai/question-drafts/${id}/approve`, {}, true),
    onSuccess: () => { cache.invalidateQueries({ queryKey: key }); onAdded(); toast.success("Added to the bank."); },
    onError: (e) => toast.error(e instanceof Error ? e.message : "It was not added. Try again."),
  });
  const discard = useMutation({
    mutationFn: async (id: string) => axiosDelete(`ai/question-drafts/${id}`, true),
    onSuccess: () => { cache.invalidateQueries({ queryKey: key }); toast.success("Draft discarded."); },
    onError: (e) => toast.error(e instanceof Error ? e.message : "It was not discarded. Try again."),
  });

  const go = () => {
    if (!skill) return setProblem("Choose the trait the questions test.");
    setProblem("");
    write.mutate();
  };
  const trait = (id: string) => skills.find((s) => s._id === id)?.skill_name ?? "Trait";
  const list = drafts.data ?? [];

  return (
    <section aria-labelledby="ai-drafts-title" className="rounded-card bg-card shadow-resting p-6 space-y-6">
      <div>
        <h2 id="ai-drafts-title" className="font-display font-extrabold text-h4 tracking-display flex items-center gap-3"><Assist className="w-6 h-6 text-primary" /> Draft questions with AI.</h2>
        <p className="text-foreground-secondary mt-2 max-w-prose">Writes scenario questions for {departmentName}, in the bank's format. They wait below as drafts: none reaches a candidate until you add it to the bank.</p>
      </div>

      {write.isPending ? <Loader label="Writing the questions" hint="This can take a minute." /> : (
        <div className="space-y-5">
          <div className="grid gap-5 md:grid-cols-2">
            <Field label="Trait" id="ai-q-trait" problem={problem}>
              <Dropdown id="ai-q-trait" placeholder="Choose a trait" value={skill} onChange={setSkill} options={skills.map((s) => ({ value: s._id, label: s.skill_name }))} />
            </Field>
            <Choice label="How many" value={count} onChange={setCount} options={COUNTS.map((c) => ({ value: c, label: c }))} />
          </div>
          <Field label="Anything to cover or leave out" id="ai-q-notes" hint="For example, the situations staff in this department meet.">
            <Textarea id="ai-q-notes" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={2000} />
          </Field>
          {write.error && <p role="alert" className="text-destructive">{write.error.message}</p>}
          <p className="text-sm text-muted-foreground">This sends the department, the trait, your notes and the questions already in the bank to the AI service. No candidate data is sent.</p>
          <Button type="button" variant="outline" onClick={go}>Write drafts</Button>
        </div>
      )}

      <div className="border-t border-border pt-5 space-y-4">
        <h3 className="font-semibold">{list.length ? `${list.length} draft${list.length === 1 ? "" : "s"} waiting.` : "No drafts waiting."}</h3>
        {drafts.error && <p role="alert" className="text-destructive">The drafts did not load. {drafts.error.message}</p>}
        {list.map((d) => (
          <Card key={d._id} className="p-5 gap-0 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="font-semibold">{trait(d.skill_category)}</span>
              <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground tabular-nums"><Clock className="w-4 h-4" /> {d.time_seconds} seconds</span>
            </div>
            <p className="rounded-control bg-accent px-4 py-3 text-foreground-secondary break-words whitespace-pre-line">{d.scenario}</p>
            <p className="font-display font-extrabold text-h4 tracking-display break-words">{d.question_text}</p>
            <ul className="space-y-2" aria-label="Answers">
              {d.options.map((o, i) => (
                <li key={i} className={`flex items-center gap-3 rounded-control border px-4 py-2 ${i === d.correct_option_index ? "border-(--wv-action)" : "border-(--wv-border-control)"}`}>
                  <span className="wv-option__key">{LETTERS[i]}</span>
                  <span className="min-w-0 break-words">{o}</span>
                  {i === d.correct_option_index && <span className="ml-auto inline-flex items-center gap-1 text-sm font-semibold text-primary shrink-0"><Check className="w-4 h-4" /> Right answer</span>}
                </li>
              ))}
            </ul>
            {d.why && <p className="text-sm text-foreground-secondary"><span className="font-semibold">Why: </span>{d.why}</p>}
            {d.closest && <p className="text-sm text-muted-foreground">Somewhat like a question already in the bank ({Math.round(d.closest.similarity * 100)}% the same words). Check it is different enough.</p>}
            <div className="flex flex-wrap gap-3 pt-2">
              <Button type="button" disabled={approve.isPending || discard.isPending} onClick={() => approve.mutate(d._id)}><Check className="w-4 h-4" /> Add to the bank</Button>
              <Button type="button" variant="ghost" disabled={approve.isPending || discard.isPending}
                onClick={async () => { if (await confirm({ title: "Discard this draft?", body: "It is not added to the bank.", yes: "Discard", no: "Keep it" })) discard.mutate(d._id); }}>
                <Trash2 className="w-4 h-4" /> Discard
              </Button>
            </div>
          </Card>
        ))}
      </div>
    </section>
  );
};
