import { percent } from "../../../lib/pipeline";

interface Score { skill_id: string; skill_name: string; percentage: number | null }

/** The traits that were tested, in words. One can be brought to the front. */
export const TraitScores = ({ skills, first, className = "" }: { skills: Score[]; first?: string; className?: string }) => {
  const tested = skills.filter((s) => s.percentage != null).sort((a, b) => Number(b.skill_id === first) - Number(a.skill_id === first));
  if (!tested.length) return null;
  return (
    <ul className={`flex flex-wrap gap-x-4 gap-y-1 text-sm text-foreground-secondary ${className}`} aria-label="Scores by trait">
      {tested.map((s) => <li key={s.skill_id} className="whitespace-nowrap">{s.skill_name} <span className="font-semibold tabular-nums text-foreground">{percent(s.percentage)}</span></li>)}
    </ul>
  );
};
