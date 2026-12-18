import { PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart, ResponsiveContainer, Tooltip } from "recharts"
import { useGlobalSkillPerformance } from "../../../hooks/useDashboard"
import { formatPercent } from "./pipeline"

export interface RadarSkill {
  skill_id: string
  skill_name: string
  percentage?: number | null
}

// Candidate: the app's indigo accent, filled. Average: neutral slate, dashed outline only
// (line style + fill carry identity, so it never relies on colour alone).
const CANDIDATE = "#4f46e5"
const AVERAGE = "#94a3b8"

/**
 * Radar ("polygon") of a candidate's skill %, over the all-candidate average for each skill.
 * Only skills the candidate was actually tested on become axes: plotting an untested skill at 0
 * would read as a weakness. Needs 3+ tested skills to form a shape; otherwise renders nothing.
 */
export function SkillRadar({ skills, name }: { skills: RadarSkill[]; name: string }) {
  const { data: global } = useGlobalSkillPerformance()
  const average = new Map((global ?? []).map(g => [g.skill_id, g.average_percentage]))
  const data = skills
    .filter(s => s.percentage !== null && s.percentage !== undefined)
    .map(s => ({
      skill: s.skill_name,
      candidate: s.percentage as number,
      average: average.get(s.skill_id) ?? null,
    }))

  if (data.length < 3) return null
  const hasAverage = data.some(d => d.average !== null)

  return (
    <figure className="w-full">
      <div className="h-64 w-full" role="img" aria-label={`Skill radar for ${name}: ${data.map(d => `${d.skill} ${formatPercent(d.candidate)}`).join(", ")}`}>
        <ResponsiveContainer width="100%" height="100%">
          <RadarChart data={data} outerRadius="72%" margin={{ top: 8, right: 24, bottom: 8, left: 24 }}>
            <PolarGrid stroke="#e2e8f0" />
            <PolarAngleAxis dataKey="skill" tick={{ fill: "#64748b", fontSize: 11 }} />
            <PolarRadiusAxis domain={[0, 100]} tickCount={5} tick={false} axisLine={false} />
            {hasAverage && (
              <Radar
                name="All candidates (avg.)"
                dataKey="average"
                stroke={AVERAGE}
                strokeWidth={2}
                strokeDasharray="4 3"
                fill="none"
                isAnimationActive={false}
              />
            )}
            <Radar
              name={name}
              dataKey="candidate"
              stroke={CANDIDATE}
              strokeWidth={2}
              fill={CANDIDATE}
              fillOpacity={0.18}
              dot={{ r: 3, fill: CANDIDATE, stroke: "#fff", strokeWidth: 1.5 }}
              isAnimationActive={false}
            />
            <Tooltip
              formatter={(value, series) => [typeof value === "number" ? formatPercent(value) : "—", series]}
              contentStyle={{ borderRadius: 8, borderColor: "#e2e8f0", fontSize: 12 }}
              labelStyle={{ color: "#0f172a", fontWeight: 600 }}
            />
          </RadarChart>
        </ResponsiveContainer>
      </div>
      {hasAverage && (
        <figcaption className="mt-1 flex flex-wrap items-center justify-center gap-4 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-4 rounded-sm" style={{ background: CANDIDATE, opacity: 0.6 }} /> {name}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block w-4 border-t-2 border-dashed" style={{ borderColor: AVERAGE }} /> All candidates (avg.)
          </span>
        </figcaption>
      )}
    </figure>
  )
}
