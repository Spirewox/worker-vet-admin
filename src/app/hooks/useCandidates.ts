import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import axios, { isAxiosError } from "axios"
import { axiosGet, axiosPost } from "../lib/api"
import type { AdminLevel } from "../lib/adminLevel"
import type { CandidateProfileFacts } from "../lib/candidateProfile"
import { rangeQuery, type Period } from "../lib/dateRange"

/* ================= Candidate table ================= */

export type PipelineStatus = "applied" | "shortlisted" | "interview" | "offer" | "hired" | "rejected"

export interface CandidateRow extends CandidateProfileFacts {
  _id: string
  full_name: string
  email: string
  phone: string | null
  createdAt: string | null
  cv: { filename: string; url: string } | null
  target_department: { _id: string; department_name: string } | null
  /** Department of the best attempt (the filtered department when a department filter is set). */
  score_department: { _id: string; department_name: string } | null
  best_score: number | null
  best_result: "pass" | "fail" | null
  best_attempt_id: string | null
  attempts: number
  last_submitted_at: string | null
  departments: { department_id: string; department_name: string; best_score: number; result: string; attempts: number }[]
  skills: { skill_id: string; skill_name: string; percentage: number | null }[]
  pipeline_status: PipelineStatus | null
  applications: number
}

export interface CandidateListRes {
  data: CandidateRow[]
  meta: {
    page: number
    limit: number
    total: number
    totalPages: number
    sort: string
    order: "asc" | "desc" | null
    search: string | null
  }
}

export interface CandidateFilters {
  search?: string
  department?: string
  min_score?: number
  max_score?: number
  result?: "pass" | "fail" | "not_taken"
  has_cv?: boolean
  submitted_from?: string
  submitted_to?: string
  skill?: string
  min_skill?: number
  status?: PipelineStatus | "none"
  /** Case-insensitive "contains" match on the candidate's location. */
  location?: string
  /** Minimum years of experience. */
  min_experience?: number
  /** Column name or `skill:<skillId>`. */
  sort?: string
  order?: "asc" | "desc"
}

export interface CandidateListParams extends CandidateFilters {
  enabled: boolean
  page: number
  limit: number
}

export const candidateQueryString = (params: CandidateFilters & { page?: number; limit?: number }) => {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (key === "enabled" || value === undefined || value === null || value === "") continue
    query.append(key, String(value))
  }
  return query.toString()
}

const fetchCandidates = async (params: CandidateListParams) => {
  const response = await axiosGet(`users/candidates/recent-activity?${candidateQueryString(params)}`, true)
  return response as CandidateListRes
}

export const useCandidates = (params: CandidateListParams) => {
  return useQuery({
    queryKey: ["candidates", params],
    enabled: params.enabled,
    queryFn: () => fetchCandidates(params),
    placeholderData: previous => previous,
    retry: false,
  })
}

/** Downloads the current filtered + sorted view as CSV (all pages). */
export const downloadCandidatesCsv = async (filters: CandidateFilters) => {
  try {
    const res = await axios.get(
      `${import.meta.env.VITE_BASE_URL}users/candidates/export?${candidateQueryString(filters)}`,
      { withCredentials: true, responseType: "blob" },
    )
    const disposition = String(res.headers["content-disposition"] ?? "")
    const filename = /filename="([^"]+)"/.exec(disposition)?.[1] ?? "candidates.csv"
    const url = URL.createObjectURL(res.data as Blob)
    const link = document.createElement("a")
    link.href = url
    link.download = filename
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  } catch (error) {
    if (isAxiosError(error)) {
      const data = error.response?.data
      const text = data instanceof Blob ? await data.text() : ""
      let message = error.message
      try { message = JSON.parse(text).message ?? message } catch { /* not JSON */ }
      throw new Error(Array.isArray(message) ? message[0] : message)
    }
    throw error
  }
}

export interface CandidateSkill {
    "skill_id": string,
    "skill_name": string,
    "percentage" ?: number
    "message" ?: string
}

export interface CandidateSkillRes
{
  "candidate_id": string,
  "candidate_name": string,
  "total_assessments": number,
  "pass_rate": number,
  "avg_score": number,
  "skills": CandidateSkill[]
}


const fetchCandidateSkills = async (id : string) => {
  const response = await axiosGet(`assessment/candidate/${id}/skills`, true);
  return response as CandidateSkillRes
};

// Custom hook
export const useCandidateSkills = (id : string) => {
  return useQuery({
    queryKey: ["candidate-skills",id],
    enabled : !!id ,
    queryFn: ()=>fetchCandidateSkills(id),
    retry : false,
  });
};



export interface AssessmentHistory {
  "date": Date,
  "job_name": string,
  department_name : string,
  "score": string,
  "percentage": number,
  "result": "pass" | "fail",
  // Optional per-skill score breakdown for this assessment.
  skills ?: { skill_name: string; percentage: number }[]
}



const fetchCandidateAssessmentHistory = async (id : string) => {
  const response = await axiosGet(`assessment/history/${id}`, true);
  return response as AssessmentHistory[]
};

// Custom hook
export const useCandidateAssessmentHistory = (id : string) => {
  return useQuery({
    queryKey: ["canidate-assessment-history",id],
    enabled : !!id ,
    queryFn: ()=>fetchCandidateAssessmentHistory(id),
    retry : false,
  });
};

export interface AssessmentRe {
    "participant_name": string,
    "job_department": string,
    "percentage": number,
    "result": "pass" | "fail",
    "submitted_at": Date | null
}

const fetchRecentAssessments = async (period?: Period) => {
  const response = await axiosGet(`assessment/recent?${rangeQuery(period)}`, true);
  return response as AssessmentRe[]
};

// Custom hook
export const useRecentAssessments= (enabled : boolean, period?: Period) => {
  return useQuery({
    queryKey: ["assessments", period?.from, period?.to],
    enabled,
    queryFn: ()=>fetchRecentAssessments(period),
    retry : false,
  });
};

export interface DepartmentPassRate {
  
  "department_name": string,
  "percentage": number,
  "total_people": number,
  "total_passed": number
}

const fetchDepartmentsPassRate = async (period?: Period) => {
  const response = await axiosGet(`assessment/department/pass-rate?${rangeQuery(period)}`, true);
  return response as DepartmentPassRate[]
};

// Custom hook
export const useDepartmentsPassRate= (enabled : boolean, period?: Period) => {
  return useQuery({
    queryKey: ["department-passrates", period?.from, period?.to],
    enabled,
    queryFn: ()=>fetchDepartmentsPassRate(period),
    retry : false,
  });
};

export interface AdminUser {
  _id: string;
  full_name: string;
  email: string;
  /** Missing on an admin from before levels existed, who is an owner. */
  admin_level?: AdminLevel | null;
  status: 'active' | 'inactive';
  createdAt: string;
}

const fetchAdmins = async () => {
  const response = await axiosGet('users/admins', true);
  return response as AdminUser[];
};

export const useAdmins = (enabled: boolean) => {
  return useQuery({
    queryKey: ['admins'],
    enabled,
    queryFn: fetchAdmins,
    retry: false,
  });
};
/* ================= Candidate drawer ================= */

export interface CandidateAttempt {
  _id: string
  department_name: string | null
  status: "in_progress" | "submitted" | "expired"
  result: "pass" | "fail" | null
  percentage: number | null
  total_score: number | null
  max_score: number | null
  started_at: string | null
  submitted_at: string | null
  time_taken_seconds: number | null
  /** Spec 3: pass mark the result was frozen under (null = before spec 3, i.e. 50%). */
  pass_mark?: number | null
  integrity?: IntegrityFlag | null
  can_review: boolean
}

/** Spec 3: tab switches / blurs / pastes and timing problems, shown as a flag (never an automatic fail). */
export interface IntegrityFlag {
  recorded: boolean
  tab_switches: number
  blur_count: number
  paste_attempts: number
  flagged: boolean
  reasons: string[]
}

export const useCandidateAttempts = (candidateId?: string) => {
  return useQuery({
    queryKey: ["candidate-attempts", candidateId],
    enabled: !!candidateId,
    queryFn: async () => (await axiosGet(`assessment/review/candidate/${candidateId}/attempts`, true)) as CandidateAttempt[],
    retry: false,
  })
}

export interface AnswerReviewRow {
  number: number
  question_id: string | null
  scenario: string | null
  question_text: string
  options: { option_id: string; content: string }[]
  answered: boolean
  selected_option_id: string | null
  selected_option_text: string | null
  correct_option_id: string | null
  correct_option_text: string | null
  is_correct: boolean
  skill_id: string | null
  skill_name: string | null
  time_seconds: number | null
  /** Spec 3: seconds the candidate spent; late = over the limit, not scored. */
  time_spent_seconds?: number | null
  late?: boolean
}

export interface AnswerReviewRes {
  attempt: {
    _id: string
    candidate: { _id: string; full_name: string; email: string } | null
    department: { _id: string; department_name: string | null }
    status: string
    result: "pass" | "fail"
    percentage: number
    total_score: number
    max_score: number
    started_at: string | null
    submitted_at: string | null
    time_taken_seconds: number | null
    pass_mark?: number | null
    integrity?: IntegrityFlag
  }
  answers: AnswerReviewRow[]
  skills: { skill_id: string | null; skill_name: string; correct: number; total: number; percentage: number }[]
  totals: { questions: number; answered: number; correct: number }
}

export const useAttemptAnswers = (attemptId?: string | null) => {
  return useQuery({
    queryKey: ["attempt-answers", attemptId],
    enabled: !!attemptId,
    queryFn: async () => (await axiosGet(`assessment/${attemptId}/answers`, true)) as AnswerReviewRes,
    retry: false,
  })
}

export interface AdminRef { _id: string; full_name: string }

export interface CandidateApplication {
  _id: string
  status: PipelineStatus
  /** Spec 6: `invited` when created by accepting an invitation. */
  source?: "direct" | "invited"
  invitation_id?: string | null
  createdAt: string
  updatedAt: string
  job: { _id: string; job_title: string; is_active: boolean; department_id: string; department_name: string | null } | null
  status_history: { status: PipelineStatus; at: string; note: string | null; by_admin: AdminRef | null }[]
  notes: { _id: string; text: string; at: string; by_admin: AdminRef | null }[]
}

export const useCandidateApplications = (candidateId?: string) => {
  return useQuery({
    queryKey: ["candidate-applications", candidateId],
    enabled: !!candidateId,
    queryFn: async () => (await axiosGet(`jobs/applications/candidate/${candidateId}`, true)) as CandidateApplication[],
    retry: false,
  })
}

/** Refreshes every view that shows pipeline status after a change. */
const invalidatePipeline = (queryClient: ReturnType<typeof useQueryClient>) => {
  queryClient.invalidateQueries({ queryKey: ["candidate-applications"] })
  queryClient.invalidateQueries({ queryKey: ["job-applicants"] })
  queryClient.invalidateQueries({ queryKey: ["candidates"] })
  queryClient.invalidateQueries({ queryKey: ["jobs"] })
}

export const useUpdateApplicationStatus = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (vars: { applicationId: string; status: PipelineStatus; note?: string; notify?: boolean }) =>
      (await axiosPost(
        `jobs/applications/${vars.applicationId}/status`,
        { status: vars.status, note: vars.note, notify: vars.notify },
        true,
      )) as CandidateApplication & { email?: { sent: boolean; error: string | null } },
    onSuccess: () => invalidatePipeline(queryClient),
  })
}

export const useAddApplicationNote = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (vars: { applicationId: string; text: string }) =>
      (await axiosPost(`jobs/applications/${vars.applicationId}/notes`, { text: vars.text }, true)) as CandidateApplication,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["candidate-applications"] }),
  })
}
