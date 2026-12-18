import type { PipelineStatus } from "../../../hooks/useCandidates"

export const PIPELINE_STATUSES: PipelineStatus[] = ["applied", "shortlisted", "interview", "offer", "hired", "rejected"]

export const STATUS_LABEL: Record<PipelineStatus, string> = {
  applied: "Applied",
  shortlisted: "Shortlisted",
  interview: "Interview",
  offer: "Offer",
  hired: "Hired",
  rejected: "Rejected",
}

export const STATUS_CLASS: Record<PipelineStatus, string> = {
  applied: "bg-slate-100 text-slate-700 border-slate-200",
  shortlisted: "bg-sky-50 text-sky-700 border-sky-200",
  interview: "bg-indigo-50 text-indigo-700 border-indigo-200",
  offer: "bg-amber-50 text-amber-800 border-amber-200",
  hired: "bg-emerald-50 text-emerald-700 border-emerald-200",
  rejected: "bg-rose-50 text-rose-700 border-rose-200",
}

/** Mirror of the backend rules in worker-vet-be/src/job/application-pipeline.ts. */
export const ALLOWED_TRANSITIONS: Record<PipelineStatus, PipelineStatus[]> = {
  applied: ["shortlisted", "interview", "rejected"],
  shortlisted: ["applied", "interview", "offer", "rejected"],
  interview: ["shortlisted", "offer", "rejected"],
  offer: ["interview", "hired", "rejected"],
  hired: ["offer"],
  rejected: ["applied", "shortlisted"],
}

/** A date, or "—" for missing/invalid values (never "Invalid Date"). */
export const formatDate = (value?: string | Date | null, withTime = false) => {
  if (!value) return "—"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "—"
  return withTime
    ? date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })
    : date.toLocaleDateString(undefined, { dateStyle: "medium" })
}

export const formatDuration = (seconds?: number | null) => {
  if (seconds === null || seconds === undefined) return "—"
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  if (h) return `${h}h ${m}m`
  if (m) return `${m}m ${s.toString().padStart(2, "0")}s`
  return `${s}s`
}

export const formatPercent = (value?: number | null) => (value === null || value === undefined ? "—" : `${Math.round(value * 10) / 10}%`)

/** Text colour for a score percentage. */
export const scoreClass = (value?: number | null) => {
  if (value === null || value === undefined) return "text-slate-400"
  if (value >= 80) return "text-emerald-700"
  if (value >= 50) return "text-slate-900"
  return "text-rose-600"
}

export const initials = (name?: string) =>
  (name ?? "?")
    .split(" ")
    .filter(Boolean)
    .map(n => n[0])
    .join("")
    .substring(0, 2)
    .toUpperCase()
