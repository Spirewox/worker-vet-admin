import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { axiosGet, axiosPost } from "../lib/api"
import type { CandidateProfileFacts } from "../lib/candidateProfile"

/* Spec 6: inviting candidates who passed a department exam (worker-vet-be/src/invitation). */

export type InvitationType = "apply" | "interview"
export type InvitationStatus = "pending" | "accepted" | "declined" | "expired" | "revoked"

export interface RecommendedCandidate {
  candidate: CandidateProfileFacts & {
    _id: string
    full_name: string
    email: string
    phone: string | null
    cv: { filename: string; url: string } | null
    target_department: { _id: string; department_name: string | null } | null
  }
  rank: number | null
  best_score: number
  best_attempt_id: string
  best_submitted_at: string | null
  attempts: number
  skills: { skill_id: string; skill_name: string; percentage: number | null }[]
  last_invite: { _id: string; type: InvitationType; status: InvitationStatus; createdAt: string; responded_at: string | null } | null
}

export interface RecommendedRes {
  data: RecommendedCandidate[]
  /** Spec 3: below_requirements = passed but under this job's min_score / skill minimums. */
  summary: { eligible: number; passed: number; pending_invites: number; below_requirements?: number }
  meta: {
    page: number
    limit: number
    total: number
    totalPages: number
    sort: RecommendedSort
    order: "asc" | "desc"
    requirements?: { min_score: number | null; required_skills: { skill: string; min_pct: number }[] }
    /** Spec 3 guardrail: the department hasn't enough active questions, so nobody is recommended. */
    warning?: string | null
    job: { _id: string; job_title: string; is_active: boolean; department: { _id: string; department_name: string } }
  }
}

export type RecommendedSort = "score" | "name" | "experience" | "submitted"

export interface RecommendedParams {
  page?: number
  limit?: number
  search?: string
  min_score?: number
  location?: string
  min_experience?: number
  sort?: RecommendedSort
  order?: "asc" | "desc"
}

const qs = (params: object) => {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") query.append(key, String(value))
  }
  return query.toString()
}

export const useRecommended = (jobId: string | undefined, params: RecommendedParams, enabled = true) =>
  useQuery({
    queryKey: ["job-recommended", jobId, params],
    enabled: enabled && !!jobId,
    queryFn: async () => (await axiosGet(`jobs/${jobId}/recommended?${qs(params)}`, true)) as RecommendedRes,
    placeholderData: keepPreviousData,
    retry: false,
  })

export interface AdminInvitation {
  _id: string
  type: InvitationType
  status: InvitationStatus
  message: string | null
  expires_at: string
  createdAt: string
  responded_at: string | null
  decline_reason: string | null
  email_sent_at: string | null
  email_error: string | null
  resend_count: number
  application_id: string | null
  candidate: { _id: string; full_name: string; email: string } | null
  job: { _id: string; job_title: string; is_active: boolean } | null
  invited_by: { _id: string; full_name: string } | null
  can_revoke: boolean
  can_resend: boolean
}

export interface InvitationListRes {
  data: AdminInvitation[]
  summary: { total: number; by_status: Record<InvitationStatus, number> }
  meta: { page: number; limit: number; total: number; totalPages: number }
}

export interface InvitationListParams {
  job?: string
  candidate?: string
  status?: InvitationStatus
  page?: number
  limit?: number
}

export const useInvitations = (params: InvitationListParams, enabled = true) =>
  useQuery({
    queryKey: ["invitations", params],
    enabled: enabled && !!(params.job || params.candidate),
    queryFn: async () => (await axiosGet(`invitations?${qs(params)}`, true)) as InvitationListRes,
    placeholderData: keepPreviousData,
    retry: false,
  })

export interface InviteResult {
  candidate_id: string
  full_name: string | null
  email: string | null
  outcome: "invited" | "email_failed" | "skipped" | "eligible"
  reason?: string
  reason_message?: string
  invitation_id?: string
  email_error?: string
}

export interface InviteRes {
  job_id: string
  type: InvitationType
  dry_run: boolean
  counts: { invited: number; email_failed: number; skipped: number; eligible: number }
  results: InviteResult[]
}

/** Refreshes every view that shows invites or pipeline state. */
const invalidateInvites = (queryClient: ReturnType<typeof useQueryClient>) => {
  queryClient.invalidateQueries({ queryKey: ["invitations"] })
  queryClient.invalidateQueries({ queryKey: ["job-recommended"] })
  queryClient.invalidateQueries({ queryKey: ["invite-eligibility"] })
}

export const useSendInvitations = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (vars: { jobId: string; candidate_ids: string[]; type: InvitationType; message?: string }) =>
      (await axiosPost(
        `jobs/${vars.jobId}/invitations`,
        { candidate_ids: vars.candidate_ids, type: vars.type, message: vars.message || undefined },
        true,
      )) as InviteRes,
    onSuccess: () => invalidateInvites(queryClient),
  })
}

export const useRevokeInvitation = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => (await axiosPost(`invitations/${id}/revoke`, {}, true)) as AdminInvitation,
    onSuccess: () => invalidateInvites(queryClient),
  })
}

export const useResendInvitation = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => (await axiosPost(`invitations/${id}/resend`, {}, true)) as AdminInvitation,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["invitations"] }),
  })
}

export interface EligibilityRes {
  candidates: { _id: string; full_name: string | null }[]
  jobs: {
    job_id: string
    job_title: string
    department_name: string | null
    eligible: { candidate_id: string; best_score: number }[]
    skipped: { candidate_id: string; reason: string; reason_message: string }[]
  }[]
}

/** Which open jobs these candidates can be invited to (POST, since the id list can be long). */
export const useInviteEligibility = (candidateIds: string[], enabled: boolean) =>
  useQuery({
    queryKey: ["invite-eligibility", [...candidateIds].sort()],
    enabled: enabled && candidateIds.length > 0,
    queryFn: async () => (await axiosPost("invitations/eligibility", { candidate_ids: candidateIds }, true)) as EligibilityRes,
    retry: false,
  })

export const INVITE_TYPE_LABEL: Record<InvitationType, string> = {
  apply: "Invite to apply",
  interview: "Invite to interview",
}

export const INVITE_STATUS_LABEL: Record<InvitationStatus, string> = {
  pending: "Pending",
  accepted: "Accepted",
  declined: "Declined",
  expired: "Expired",
  revoked: "Revoked",
}

export const INVITE_STATUS_CLASS: Record<InvitationStatus, string> = {
  pending: "bg-amber-50 text-amber-800 border-amber-200",
  accepted: "bg-emerald-50 text-emerald-700 border-emerald-200",
  declined: "bg-rose-50 text-rose-700 border-rose-200",
  expired: "bg-slate-100 text-slate-500 border-slate-200",
  revoked: "bg-slate-100 text-slate-500 border-slate-200",
}

/** Max candidates per invite call (server limit). */
export const MAX_INVITES = 50
