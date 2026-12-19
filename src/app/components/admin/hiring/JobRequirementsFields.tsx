import { Plus, X } from "lucide-react";
import { Input } from "../../ui/input";
import { Label } from "../../ui/label";
import { Button } from "../../ui/button";
import { useSkills } from "../../../hooks/useSettings";
import type { JobSkillRequirement } from "../../../interface/job.interface";

interface Props {
  minScore: number | null | undefined;
  requiredSkills: JobSkillRequirement[] | undefined;
  passMark?: number;
  onChange: (next: { min_score: number | null; required_skills: JobSkillRequirement[] }) => void;
}

/**
 * Spec 3: optional per-job bar on top of department certification. Used by the applicants'
 * "Meets requirements" badge, Recommended, invite eligibility and the candidate's apply check.
 */
export const JobRequirementsFields = ({ minScore, requiredSkills, passMark, onChange }: Props) => {
  const { data: skills } = useSkills();
  const rows = requiredSkills ?? [];
  const min = minScore ?? null;
  const update = (patch: Partial<{ min_score: number | null; required_skills: JobSkillRequirement[] }>) =>
    onChange({ min_score: min, required_skills: rows, ...patch });
  const skillId = (r: JobSkillRequirement) => (typeof r.skill === "string" ? r.skill : r.skill?._id ?? "");
  const unused = (skills ?? []).filter(s => !rows.some(r => skillId(r) === s._id));

  return (
    <fieldset className="space-y-3 rounded-lg border border-slate-200 p-4">
      <legend className="px-1 text-sm font-semibold text-slate-900">Score requirements (optional)</legend>
      <p className="text-xs text-slate-500">
        Candidates must pass the department assessment{passMark ? ` (${passMark}%)` : ""}. Set a higher bar for this job to
        filter Recommended, block invites and applications below it.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="job-min-score">Minimum overall score (%)</Label>
          <Input
            id="job-min-score"
            type="number"
            min={1}
            max={100}
            placeholder="No minimum"
            value={min ?? ""}
            onChange={e => update({ min_score: e.target.value === "" ? null : Math.max(1, Math.min(100, Math.round(Number(e.target.value)))) })}
          />
        </div>
      </div>
      <div className="space-y-2">
        <Label>Minimum per skill</Label>
        {rows.length === 0 && <p className="text-xs text-slate-400">No skill minimums.</p>}
        {rows.map((row, index) => {
          const id = skillId(row);
          return (
            <div key={`${id}-${index}`} className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Skill"
                className="h-9 rounded-md border border-slate-200 bg-white px-2 text-sm"
                value={id}
                onChange={e =>
                  update({ required_skills: rows.map((r, i) => (i === index ? { ...r, skill: e.target.value } : r)) })
                }
              >
                <option value="">Choose a skill…</option>
                {(skills ?? [])
                  .filter(s => s._id === id || !rows.some(r => skillId(r) === s._id))
                  .map(s => (
                    <option key={s._id} value={s._id}>
                      {s.skill_name}
                    </option>
                  ))}
              </select>
              <Input
                aria-label="Minimum percent for this skill"
                type="number"
                min={1}
                max={100}
                className="h-9 w-24"
                value={row.min_pct}
                onChange={e =>
                  update({
                    required_skills: rows.map((r, i) =>
                      i === index ? { ...r, min_pct: Math.max(1, Math.min(100, Math.round(Number(e.target.value) || 0))) } : r,
                    ),
                  })
                }
              />
              <span className="text-sm text-slate-500">%</span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-label="Remove skill minimum"
                onClick={() => update({ required_skills: rows.filter((_, i) => i !== index) })}
              >
                <X className="w-4 h-4" />
              </Button>
            </div>
          );
        })}
        {unused.length > 0 && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => update({ required_skills: [...rows, { skill: unused[0]._id, min_pct: 70 }] })}
          >
            <Plus className="w-4 h-4 mr-1" /> Add skill minimum
          </Button>
        )}
      </div>
    </fieldset>
  );
};
