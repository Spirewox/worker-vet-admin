import { useState } from "react";
import { useQuestionStats } from "../../hooks/useQuestionQueries";
import { DataTable } from "../brand/DataTable";
import { LoadingTable } from "../brand/Loader";
import type { Question } from "../../interface/question.interface";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { formatPercent } from "../../lib/percent";

/** How many people get each question right, hardest first. Read only when it is opened. */
export const QuestionStatsPanel = ({ departmentId, questions = [] }: { departmentId: string; questions?: Question[] }) => {
  const [open, setOpen] = useState(false);
  // The figures come without the scenario, and many questions end in the same words.
  const scenes = new Map(questions.map((q) => [q._id, q.scenario?.trim()]));
  const { data, isLoading, error } = useQuestionStats(departmentId, open);
  return (
    <section className="space-y-4" aria-labelledby="question-stats">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-card bg-card shadow-resting p-6">
        <div>
          <h2 id="question-stats" className="font-display font-extrabold text-h4 tracking-display">How hard each question is.</h2>
          <p className="text-muted-foreground mt-1">{open && data?.total ? `${data.flagged} of ${data.total} to look at. A question is marked once 5 people have answered it.` : "How many people get each one right."}</p>
        </div>
        <Button variant="outline" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Hide" : "Show"}</Button>
      </div>
      {open && (isLoading ? <LoadingTable rows={3} label="Loading the figures" />
        : error ? <p role="alert" className="text-destructive">The figures did not load. {error.message}</p>
        : !data?.questions.length ? <p className="text-muted-foreground">No questions in use.</p> : (
          <DataTable label="How hard each question is" rows={data.questions} rowKey={(q) => q.question_id} minWidth={640} columns={[
            { key: "q", head: "Question", cell: (q) => {
              const scene = scenes.get(q.question_id);
              return (
                <div className="max-w-prose space-y-1">
                  {scene && scene !== q.question_text.trim() && <p className="text-sm text-muted-foreground">{scene}</p>}
                  <p>{q.question_text}</p>
                  {q.flag && <Badge variant="warning">{q.flag === "too_hard" ? "Nearly all get it wrong" : "Nearly all get it right"}</Badge>}
                </div>
              );
            } },
            { key: "trait", head: "Trait", cell: (q) => q.skill_name ?? "—" },
            { key: "seen", head: "Seen by", num: true, cell: (q) => q.served },
            { key: "right", head: "Got it right", num: true, cell: (q) => formatPercent(q.percent_correct) },
            { key: "time", head: "Average seconds", num: true, cell: (q) => (q.average_time_seconds == null ? "—" : Math.round(q.average_time_seconds)) },
          ]} />
        ))}
    </section>
  );
};
