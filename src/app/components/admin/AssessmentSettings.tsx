import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { useQuestionBank, type AssessmentSettings, type QBank } from "../../hooks/useQuestionQueries";
import { axiosPatch } from "../../lib/api";
import { LoadingBlock } from "../brand/Loader";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../ui/card";
import { Input } from "../ui/input";
import { Label } from "../ui/label";

const DEFAULTS: AssessmentSettings = { question_count: 20, pass_mark: 50, max_attempts: 3, cooldown_hours: 72 };
const FIELDS: { key: keyof AssessmentSettings; label: string; min: number; max: number }[] = [
  { key: "pass_mark", label: "Pass mark (%)", min: 1, max: 100 },
  { key: "question_count", label: "Questions in a test", min: 5, max: 100 },
  { key: "max_attempts", label: "Tries allowed", min: 1, max: 20 },
  { key: "cooldown_hours", label: "Hours between tries", min: 0, max: 1440 },
];
type Draft = Record<keyof AssessmentSettings, string>;
const written = (s: AssessmentSettings) => Object.fromEntries(FIELDS.map((f) => [f.key, String(s[f.key])])) as Draft;

/** The rules of each department's test. An owner changes them; anyone else reads them. */
export const AssessmentSettingsCard = ({ canEdit }: { canEdit: boolean }) => {
  const { data: bank, isLoading, error } = useQuestionBank();
  return (
    <Card>
      <CardHeader>
        <CardTitle>Test rules.</CardTitle>
        <CardDescription>For each department. A change counts from the next test on. Results already given keep the pass mark they had.</CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? <LoadingBlock className="h-48 rounded-control" label="Loading the test rules" />
          : error ? <p role="alert" className="text-destructive">The rules did not load. {error.message}</p>
          : !bank?.length ? <p className="text-muted-foreground">No departments yet.</p>
          : <ul className="divide-y divide-border border-y border-border">{bank.map((d) => <Rules key={`${d.department_id} ${JSON.stringify(d.settings)}`} of={d} canEdit={canEdit} />)}</ul>}
      </CardContent>
    </Card>
  );
};

const Rules = ({ of: d, canEdit }: { of: QBank; canEdit: boolean }) => {
  const cache = useQueryClient();
  const saved = d.settings ?? DEFAULTS;
  const kept = JSON.stringify(written(saved));
  // Rules saved elsewhere arrive under a new key, so the boxes begin again from them.
  const [draft, setDraft] = useState(() => written(saved));
  const save = useMutation({ mutationFn: async () => axiosPatch(`departments/${d.department_id}/settings`, Object.fromEntries(FIELDS.map((f) => [f.key, Number(draft[f.key])])), true) });

  const wrong = FIELDS.filter((f) => { const n = Number(draft[f.key]); return !draft[f.key] || !Number.isInteger(n) || n < f.min || n > f.max; });
  const changed = JSON.stringify(draft) !== kept;
  const short = saved.question_count - d.question_count;
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (wrong.length || !changed) return;
    save.mutate(undefined, {
      onSuccess: () => { toast.success(`Rules saved for ${d.department_name}.`); for (const key of ["question-bank", "departments"]) cache.invalidateQueries({ queryKey: [key] }); },
      onError: (x) => { toast.error(x.message || "The rules were not saved. Try again."); },
    });
  };
  return (
    <li className="py-5">
      <form onSubmit={submit} className="space-y-4">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h4 className="font-semibold">{d.department_name}</h4>
          <Badge variant={short > 0 ? "warning" : "success"}>{short > 0 ? `Needs ${short} more question${short === 1 ? "" : "s"}` : "Ready"}</Badge>
        </div>
        {short > 0 && <p className="text-sm text-muted-foreground">Nobody can take this test, and it is not offered at sign-up, until it has enough questions.</p>}
        {canEdit ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 items-end">
            {FIELDS.map((f) => {
              const id = `rule-${d.department_id}-${f.key}`;
              return <div key={f.key} className="space-y-2"><Label htmlFor={id}>{f.label}</Label><Input id={id} type="number" min={f.min} max={f.max} value={draft[f.key]} aria-invalid={wrong.includes(f)} onChange={(e) => setDraft({ ...draft, [f.key]: e.target.value })} /></div>;
            })}
          </div>
        ) : <dl className="grid grid-cols-2 lg:grid-cols-4 gap-4">{FIELDS.map((f) => <div key={f.key}><dt className="text-sm text-muted-foreground">{f.label}</dt><dd className="font-semibold tabular-nums">{saved[f.key]}</dd></div>)}</dl>}
        {!!wrong.length && <p role="alert" className="text-sm text-destructive">{wrong.map((f) => `${f.label}: a whole number from ${f.min} to ${f.max}.`).join(" ")}</p>}
        {canEdit && changed && <Button type="submit" variant="outline" disabled={save.isPending || !!wrong.length}>{save.isPending ? "Saving" : "Save these rules"}</Button>}
      </form>
    </li>
  );
};
