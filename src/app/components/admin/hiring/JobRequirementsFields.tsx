import { useSkills } from "../../../hooks/useSettings";
import type { JobSkillRequirement } from "../../../interface/job.interface";
import { Dropdown } from "../../brand/Dropdown";
import { Plus, X } from "../../brand/icons";
import { Button } from "../../ui/button";
import { Input } from "../../ui/input";
import { Label } from "../../ui/label";

export const skillId = (r: JobSkillRequirement) => (typeof r.skill === "string" ? r.skill : r.skill?._id ?? "");
const between = (text: string) => Math.max(1, Math.min(100, Math.round(Number(text) || 0)));

/** What a job asks for beyond passing the department's test. Anyone below it cannot apply or be invited. */
export const JobRequirementsFields = ({ minScore, requiredSkills, passMark, onChange }: {
  minScore?: number | null; requiredSkills?: JobSkillRequirement[]; passMark?: number; onChange: (next: { min_score: number | null; required_skills: JobSkillRequirement[] }) => void;
}) => {
  const { data: skills } = useSkills();
  const rows = requiredSkills ?? [];
  const min = minScore ?? null;
  const put = (required_skills: JobSkillRequirement[]) => onChange({ min_score: min, required_skills });
  const taken = rows.map(skillId);
  const free = (skills ?? []).filter((s) => s.is_active !== false && !taken.includes(s._id));
  return (
    <fieldset className="space-y-4 border-t border-border pt-5">
      <legend className="sr-only">Test scores this job asks for</legend>
      <div>
        <p className="font-semibold">Test scores this job asks for</p>
        <p className="text-sm text-muted-foreground mt-1">Everyone must pass the department's test{passMark ? `, at ${passMark}%` : ""}. Ask for more here if this job needs it. People below it cannot apply or be invited.</p>
      </div>
      <div className="space-y-2 max-w-xs">
        <Label htmlFor="job-min-score">Lowest overall score (%)</Label>
        <Input id="job-min-score" type="number" min={1} max={100} placeholder="No minimum" value={min ?? ""} onChange={(e) => onChange({ min_score: e.target.value === "" ? null : between(e.target.value), required_skills: rows })} />
      </div>
      {rows.map((row, i) => {
        const id = skillId(row);
        const name = skills?.find((s) => s._id === id)?.skill_name ?? "this trait";
        return (
          <div key={id || i} className="flex items-center gap-2">
            <Dropdown className="flex-1" label="Trait" value={id} onChange={(skill) => put(rows.map((r, n) => (n === i ? { ...r, skill } : r)))} options={(skills ?? []).filter((s) => s._id === id || !taken.includes(s._id)).map((s) => ({ value: s._id, label: s.skill_name }))} />
            <Input type="number" min={1} max={100} className="w-24" aria-label={`Lowest score in ${name}, in per cent`} value={row.min_pct} onChange={(e) => put(rows.map((r, n) => (n === i ? { ...r, min_pct: between(e.target.value) } : r)))} />
            <Button type="button" variant="outline" size="icon" title="Remove" aria-label={`Remove ${name}`} onClick={() => put(rows.filter((_, n) => n !== i))}><X className="w-4 h-4" /></Button>
          </div>
        );
      })}
      {!!free.length && <Button type="button" variant="outline" onClick={() => put([...rows, { skill: free[0]._id, min_pct: 70 }])}><Plus className="w-4 h-4" /> Ask for a trait</Button>}
    </fieldset>
  );
};
