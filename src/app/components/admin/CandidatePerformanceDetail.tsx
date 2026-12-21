import { Fragment, useState } from "react";
import { X, TrendingUp, Briefcase, ChevronDown } from "lucide-react";
import { Badge } from "../ui/badge";
import { useCandidateSkills, useCandidateAssessmentHistory } from "../../hooks/useCandidates";
import { formatDate } from "../../lib/format";

const tone = (p: number) =>
  p >= 70 ? "text-(--wv-status-passed)" : p >= 40 ? "text-(--wv-status-waiting)" : "text-destructive";
const barTone = (p: number) =>
  p >= 70 ? "bg-status-passed" : p >= 40 ? "bg-status-waiting" : "bg-destructive";

export const CandidatePerformanceDetail = ({
  candidateId,
  name,
  onClose,
}: {
  candidateId: string;
  name: string;
  onClose: () => void;
}) => {
  const { data: skills } = useCandidateSkills(candidateId);
  const { data: history } = useCandidateAssessmentHistory(candidateId);
  const [open, setOpen] = useState<number | null>(null);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-commit/50 backdrop-blur-sm p-4" onClick={onClose}>
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-3xl max-h-[88vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between p-6 border-b border-border sticky top-0 bg-white">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-full bg-accent text-primary flex items-center justify-center font-bold">
              {name.split(" ").map((n) => n[0]).join("").substring(0, 2).toUpperCase()}
            </div>
            <div>
              <h3 className="text-lg font-bold text-foreground">{name}</h3>
              <p className="text-sm text-muted-foreground">Performance overview</p>
            </div>
          </div>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground-secondary"><X className="w-5 h-5" /></button>
        </div>

        <div className="p-6 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Stat label="Assessments" value={`${skills?.total_assessments ?? 0}`} />
            <Stat label="Pass Rate" value={`${skills?.pass_rate ?? 0}%`} valueClass="text-(--wv-status-passed)" />
            <Stat label="Avg Score" value={`${skills?.avg_score ?? 0}%`} valueClass="text-primary" />
          </div>

          <div>
            <h4 className="text-sm font-bold text-foreground uppercase tracking-wider mb-3 flex items-center gap-2">
              <TrendingUp className="w-4 h-4" /> Skill Competency Profile
            </h4>
            <div className="space-y-3">
              {skills?.skills?.map((s) => (
                <div key={s.skill_id} className="space-y-1">
                  <div className="flex justify-between text-sm">
                    <span className="font-medium text-foreground-secondary">{s.skill_name}</span>
                    <span className="text-muted-foreground font-mono">{s.percentage?.toFixed(0) ?? 0}%</span>
                  </div>
                  <div className="h-2 w-full bg-muted rounded-full overflow-hidden">
                    <div className={`h-full rounded-full ${s.message ? "bg-(--wv-border)" : barTone(s.percentage ?? 0)}`} style={{ width: `${s.percentage ?? 0}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h4 className="text-sm font-bold text-foreground uppercase tracking-wider mb-3 flex items-center gap-2">
              <Briefcase className="w-4 h-4" /> Assessment History &amp; Breakdown
            </h4>
            <div className="border rounded-lg overflow-x-auto">
              <table className="w-full min-w-[560px] text-sm text-left">
                <thead className="bg-background text-muted-foreground font-medium">
                  <tr>
                    <th className="px-4 py-2.5">Date</th>
                    <th className="px-4 py-2.5">Context</th>
                    <th className="px-4 py-2.5">Score</th>
                    <th className="px-4 py-2.5 text-right">Result</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {!history?.length ? (
                    <tr><td colSpan={4} className="px-4 py-6 text-left text-muted-foreground">No history</td></tr>
                  ) : history.map((a, idx) => {
                    const has = !!a.skills?.length;
                    const isOpen = open === idx;
                    return (
                      <Fragment key={idx}>
                        <tr className={`hover:bg-background/50 ${has ? "cursor-pointer" : ""}`} onClick={() => has && setOpen(isOpen ? null : idx)}>
                          <td className="px-4 py-2.5 text-foreground-secondary">{formatDate(a.date)}</td>
                          <td className="px-4 py-2.5 font-medium text-foreground">{a.department_name}</td>
                          <td className="px-4 py-2.5 text-foreground-secondary">
                            <span className="inline-flex items-center gap-1.5">{a.score} ({a.percentage}%)
                              {has && <ChevronDown className={`w-3.5 h-3.5 text-muted-foreground transition-transform ${isOpen ? "rotate-180" : ""}`} />}
                            </span>
                          </td>
                          <td className="px-4 py-2.5 text-right">
                            <Badge variant={a.result === "pass" ? "success" : "destructive"}>{a.result === "pass" ? "PASS" : "FAIL"}</Badge>
                          </td>
                        </tr>
                        {isOpen && has && (
                          <tr className="bg-background/60">
                            <td colSpan={4} className="px-4 py-3">
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2">
                                {a.skills!.map((sk) => (
                                  <div key={sk.skill_name} className="space-y-1">
                                    <div className="flex justify-between text-xs">
                                      <span className="text-foreground-secondary">{sk.skill_name}</span>
                                      <span className={`font-semibold ${tone(sk.percentage)}`}>{sk.percentage}%</span>
                                    </div>
                                    <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
                                      <div className={`h-full rounded-full ${barTone(sk.percentage)}`} style={{ width: `${sk.percentage}%` }} />
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const Stat = ({ label, value, valueClass }: { label: string; value: string; valueClass?: string }) => (
  <div className="bg-background rounded-lg p-4 text-left">
    <p className="text-xs text-muted-foreground uppercase font-semibold">{label}</p>
    <p className={`text-2xl font-bold mt-1 ${valueClass ?? "text-foreground"}`}>{value}</p>
  </div>
);
