import { formatPercent } from "./pipeline"

export interface SkillValue {
  skill_id: string
  skill_name: string
  percentage: number | null
}

const barColour = (pct: number) => (pct >= 80 ? "bg-emerald-500" : pct >= 50 ? "bg-blue-500" : "bg-amber-500")
const textColour = (pct: number) => (pct >= 80 ? "text-emerald-700" : pct >= 50 ? "text-slate-700" : "text-rose-600")

/**
 * Compact skill profile: a small grid of "name · thin bar · %". Skills never tested (null) are left
 * out; `highlight` emphasises one skill (e.g. the one being filtered or sorted on).
 */
export function SkillBars({ skills, highlight, className = "" }: { skills: SkillValue[]; highlight?: string; className?: string }) {
  const tested = skills.filter((s): s is SkillValue & { percentage: number } => s.percentage !== null)
  if (tested.length === 0) return null
  return (
    <ul className={`grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-x-4 gap-y-1.5 ${className}`} aria-label="Skill scores">
      {tested.map(s => (
        <li key={s.skill_id} className={`min-w-0 ${highlight === s.skill_id ? "rounded bg-indigo-50 -mx-1 px-1" : ""}`}>
          <div className="flex items-baseline justify-between gap-2 text-[11px] leading-4">
            <span className="truncate text-slate-500" title={s.skill_name}>{s.skill_name}</span>
            <span className={`font-semibold tabular-nums ${textColour(s.percentage)}`}>{formatPercent(s.percentage)}</span>
          </div>
          <div className="mt-0.5 h-1 rounded-full bg-slate-100 overflow-hidden">
            <div className={`h-full rounded-full ${barColour(s.percentage)}`} style={{ width: `${Math.max(2, Math.min(100, s.percentage))}%` }} />
          </div>
        </li>
      ))}
    </ul>
  )
}
