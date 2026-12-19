import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../ui/card";
import { Input } from "../ui/input";
import { Button } from "../ui/button";
import { axiosPatch } from "../../lib/api";
import { useQuestionBank, type AssessmentSettings, type QBank } from "../../hooks/useQuestionQueries";

const DEFAULTS: AssessmentSettings = { question_count: 20, pass_mark: 50, max_attempts: 3, cooldown_hours: 72 };

const FIELDS: { key: keyof AssessmentSettings; label: string; suffix: string; min: number; max: number; help: string }[] = [
  { key: "pass_mark", label: "Pass mark", suffix: "%", min: 1, max: 100, help: "Score needed to be certified." },
  { key: "question_count", label: "Questions per attempt", suffix: "", min: 5, max: 100, help: "Spread evenly across skills." },
  { key: "max_attempts", label: "Attempts allowed", suffix: "", min: 1, max: 20, help: "Including the first one." },
  { key: "cooldown_hours", label: "Wait between attempts", suffix: "h", min: 0, max: 1440, help: "Hours after a failed or timed-out attempt." },
];

/**
 * Spec 3: per-department pass mark, question count and retake policy. Owners edit; other admins read.
 * Changes apply to new submissions only: stored results keep the mark they were scored under.
 */
export const AssessmentSettingsCard = ({ canEdit }: { canEdit: boolean }) => {
  const { data: bank, isLoading } = useQuestionBank();

  return (
    <Card>
      <CardHeader>
        <CardTitle>Assessment rules</CardTitle>
        <CardDescription>
          Pass mark, questions per attempt and retake policy for each department. Changes apply to new attempts only;
          past results keep the pass mark they were scored under.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading ? (
          <div className="h-24 rounded-lg bg-slate-100 animate-pulse" />
        ) : !bank?.length ? (
          <p className="text-sm text-slate-500">No departments yet.</p>
        ) : (
          bank.map(row => <DepartmentRules key={row.department_id} row={row} canEdit={canEdit} />)
        )}
      </CardContent>
    </Card>
  );
};

const DepartmentRules = ({ row, canEdit }: { row: QBank; canEdit: boolean }) => {
  const queryClient = useQueryClient();
  const saved = row.settings ?? DEFAULTS;
  const [draft, setDraft] = useState<Record<keyof AssessmentSettings, string>>(() => toDraft(saved));
  const [saving, setSaving] = useState(false);
  useEffect(() => setDraft(toDraft(saved)), [saved.pass_mark, saved.question_count, saved.max_attempts, saved.cooldown_hours]); // eslint-disable-line react-hooks/exhaustive-deps

  const changed = FIELDS.some(f => Number(draft[f.key]) !== saved[f.key]);
  const invalid = FIELDS.some(f => {
    const n = Number(draft[f.key]);
    return draft[f.key] === "" || !Number.isInteger(n) || n < f.min || n > f.max;
  });
  const wanted = Number(draft.question_count) || saved.question_count;
  const ready = row.question_count >= wanted;

  const save = async () => {
    try {
      setSaving(true);
      const body = Object.fromEntries(FIELDS.map(f => [f.key, Number(draft[f.key])]));
      await axiosPatch(`departments/${row.department_id}/settings`, body, true);
      toast.success(`Saved ${row.department_name}. New attempts use these rules.`);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["question-bank"] }),
        queryClient.invalidateQueries({ queryKey: ["departments"] }),
      ]);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-lg border border-slate-200 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="font-semibold text-slate-900">{row.department_name}</h4>
        {ready ? (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden /> {row.question_count} active questions
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700">
            <AlertTriangle className="w-3.5 h-3.5" aria-hidden />
            {row.question_count} of {wanted} questions needed: hidden from signup, job posting and Recommended
          </span>
        )}
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {FIELDS.map(f => {
          const id = `rules-${row.department_id}-${f.key}`;
          return (
            <div key={f.key} className="space-y-1">
              <label htmlFor={id} className="text-xs font-medium text-slate-600">
                {f.label}
                {f.suffix ? ` (${f.suffix})` : ""}
              </label>
              {canEdit ? (
                <Input
                  id={id}
                  type="number"
                  min={f.min}
                  max={f.max}
                  value={draft[f.key]}
                  onChange={e => setDraft(d => ({ ...d, [f.key]: e.target.value }))}
                  className="h-9"
                />
              ) : (
                <p id={id} className="text-sm font-semibold text-slate-900">
                  {saved[f.key]}
                  {f.suffix}
                </p>
              )}
              <p className="text-[11px] text-slate-400">{f.help}</p>
            </div>
          );
        })}
      </div>
      {canEdit && (
        <div className="flex flex-wrap items-center gap-3">
          <Button size="sm" onClick={save} disabled={!changed || invalid || saving}>
            {saving ? "Saving…" : "Save rules"}
          </Button>
          {changed && !invalid && Number(draft.pass_mark) !== saved.pass_mark && (
            <span className="text-xs text-slate-500">
              Pass mark {saved.pass_mark}% → {draft.pass_mark}% for new submissions; past results stay as they are.
            </span>
          )}
          {invalid && <span className="text-xs text-red-600">Check the values: whole numbers within the allowed range.</span>}
        </div>
      )}
    </div>
  );
};

function toDraft(s: AssessmentSettings): Record<keyof AssessmentSettings, string> {
  return {
    question_count: String(s.question_count),
    pass_mark: String(s.pass_mark),
    max_attempts: String(s.max_attempts),
    cooldown_hours: String(s.cooldown_hours),
  };
}
