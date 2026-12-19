import { useState } from "react";
import { BarChart3, ChevronDown, ChevronUp } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../ui/card";
import { Button } from "../ui/button";
import { useQuestionStats, type QuestionStat } from "../../hooks/useQuestionQueries";

const FLAG_LABEL: Record<NonNullable<QuestionStat["flag"]>, string> = {
  too_hard: "Nearly everyone fails",
  too_easy: "Nearly everyone passes",
};

/** Spec 3: difficulty per question = % of candidates who saw it and got it right. */
export const QuestionStatsPanel = ({ departmentId }: { departmentId: string }) => {
  const [open, setOpen] = useState(false);
  const { data, isLoading, isError, error } = useQuestionStats(departmentId, open);

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
        <div>
          <CardTitle className="text-base flex items-center gap-2">
            <BarChart3 className="w-4 h-4" aria-hidden /> Question difficulty
          </CardTitle>
          <CardDescription>
            % of candidates who answered each question correctly, from submitted attempts. Flags need 5+ candidates.
          </CardDescription>
        </div>
        <Button variant="outline" size="sm" onClick={() => setOpen(o => !o)} aria-expanded={open}>
          {open ? <ChevronUp className="w-4 h-4 mr-1" /> : <ChevronDown className="w-4 h-4 mr-1" />}
          {open ? "Hide" : "Show"}
        </Button>
      </CardHeader>
      {open && (
        <CardContent>
          {isLoading ? (
            <div className="h-24 rounded-lg bg-slate-100 animate-pulse" />
          ) : isError ? (
            <p className="text-sm text-red-600">{error instanceof Error ? error.message : "Failed to load"}</p>
          ) : !data?.questions.length ? (
            <p className="text-sm text-slate-500">No active questions.</p>
          ) : (
            <>
              <p className="text-sm text-slate-600 mb-3">
                {data.flagged} of {data.total} questions flagged. Hardest first.
              </p>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs uppercase tracking-wide text-slate-500 border-b">
                      <th className="py-2 pr-3 font-semibold">Question</th>
                      <th className="py-2 pr-3 font-semibold">Skill</th>
                      <th className="py-2 pr-3 font-semibold text-right">Seen</th>
                      <th className="py-2 pr-3 font-semibold text-right">Correct</th>
                      <th className="py-2 pr-3 font-semibold text-right">Avg time</th>
                      <th className="py-2 font-semibold">Flag</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.questions.map(q => (
                      <tr key={q.question_id} className="border-b last:border-0 align-top">
                        <td className="py-2 pr-3 max-w-md">
                          <span className="line-clamp-2 text-slate-800">{q.question_text}</span>
                          {q.scenario_repeats_question && (
                            <span className="text-[11px] text-slate-400">Scenario repeats the question</span>
                          )}
                        </td>
                        <td className="py-2 pr-3 text-slate-600 whitespace-nowrap">{q.skill_name ?? "—"}</td>
                        <td className="py-2 pr-3 text-right tabular-nums">{q.served}</td>
                        <td className="py-2 pr-3 text-right tabular-nums font-semibold">
                          {q.percent_correct === null ? "—" : `${q.percent_correct}%`}
                        </td>
                        <td className="py-2 pr-3 text-right tabular-nums text-slate-600">
                          {q.average_time_seconds === null ? "—" : `${q.average_time_seconds}s`}
                        </td>
                        <td className="py-2">
                          {q.flag && (
                            <span
                              className={
                                q.flag === "too_hard"
                                  ? "rounded-full bg-rose-50 px-2 py-0.5 text-xs font-medium text-rose-700"
                                  : "rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700"
                              }
                            >
                              {FLAG_LABEL[q.flag]}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </CardContent>
      )}
    </Card>
  );
};
