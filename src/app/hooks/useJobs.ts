import { useQuery } from "@tanstack/react-query";
import { axiosGet } from "../lib/api";
import type { IJob } from "../interface/job.interface";
import type { PipelineStatus } from "./useCandidates";
import { isOn } from "../lib/features";

export interface JobRes{ 
  data : IJob[],
  meta : {
    filters: {department: string | null, search: string | null}
    limit: number
    page : number
    total : number
    totalPages : number
  }
}

/** One ranked applicant: best submitted score in the job's department + skill breakdown. */
export interface JobApplicant {
  _id: string;
  status: PipelineStatus;
  /** Spec 6: `invited` when the candidate applied by accepting an invitation. */
  source?: "direct" | "invited";
  is_certified: boolean;
  createdAt: string;
  updatedAt?: string;
  rank: number | null;
  best_score: number | null;
  best_result: "pass" | "fail" | null;
  best_attempt_id: string | null;
  best_submitted_at: string | null;
  attempts: number;
  skills: { skill_id: string; skill_name: string; percentage: number | null }[];
  /** Spec 3: null when the job has no min_score / skill minimums. */
  meets_requirements?: boolean | null;
  requirement_gaps?: string[];
  applicant: {
    _id: string;
    full_name: string;
    email: string;
    phone?: string;
    cv?: {
      filename: string;
      url: string;
    } | null;
    target_department: null | { _id: string; department_name: string };
  };
}

export interface JobApplicantsSummary {
  total: number;
  by_status: Record<PipelineStatus, number>;
  average_score: number | null;
  scored: number;
}

export type ApplicantSort = "score" | "applied" | "name" | "status";

export interface JobApplicantsParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: PipelineStatus;
  sort?: ApplicantSort;
  order?: "asc" | "desc";
}

export interface JobApplicantsRes {
  data: JobApplicant[];
  summary: JobApplicantsSummary;
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    sort: ApplicantSort;
    order: "asc" | "desc";
    status: PipelineStatus | null;
    search: string | null;
    job: {
      _id: string;
      job_title: string;
      department: { _id: string; department_name: string } | null;
    };
  };
}

const fetchJobs = async (params ?: {page ?: number, limit ?: number, search ?: string, department ?: string, job ?: string}) => {
  const queryParams = new URLSearchParams();
  if (params?.page) queryParams.append('page', String(params.page));
  if (params?.limit) queryParams.append('limit', String(params.limit));
  if (params?.search) queryParams.append('search', String(params.search));

  if (params?.department) queryParams.append('department', String(params.department));

  if (params?.job) queryParams.append('job', String(params.job));
  const endpoint = `jobs/?${queryParams.toString()}`;
  const response = await axiosGet(endpoint, true);
  return response as JobRes
};

const fetchJobApplicants = async (jobId: string, params?: JobApplicantsParams) => {
  const queryParams = new URLSearchParams();
  for (const [key, value] of Object.entries(params ?? {})) {
    if (value !== undefined && value !== null && value !== "") queryParams.append(key, String(value));
  }
  const endpoint = `jobs/${jobId}/applicants?${queryParams.toString()}`;
  const response = await axiosGet(endpoint, true);
  return response as JobApplicantsRes;
};

// Custom hook
export const useJobs = (enabled : boolean, params ?: {page ?: number, limit ?: number, search ?: string, department ?: string, job ?: string} ) => {
  return useQuery({
    queryKey: ["jobs",params],
    enabled ,
    queryFn: ()=> fetchJobs(params),
    retry : false,
  });
};

const PAGE = 100;
/** Every job on record, whatever its place in the pages, so that filters and their counts cover them all. */
export const useAllJobs = (enabled: boolean) => useQuery({
  queryKey: ["jobs", "all"],
  enabled,
  queryFn: async () => {
    const first = await fetchJobs({ page: 1, limit: PAGE });
    const rest = await Promise.all(Array.from({ length: Math.max(0, (first.meta?.totalPages ?? 1) - 1) }, (_, i) => fetchJobs({ page: i + 2, limit: PAGE })));
    // A job posted while the pages were read can come twice.
    return [...new Map([first, ...rest].flatMap((p) => p.data).map((j) => [j._id, j])).values()];
  },
  retry: false,
});

export interface JobStats {
  total: number;
  active: number;
  inactive: number;
  total_applicants: number;
}

const fetchJobStats = async () => {
  const response = await axiosGet(`jobs/stats`, true);
  return response as JobStats;
};

export const useJobStats = (enabled: boolean) => {
  return useQuery({
    queryKey: ["job-stats"],
    enabled: enabled && isOn("jobStats"),
    queryFn: fetchJobStats,
    retry: false,
  });
};

export const useJobApplicants = (
  enabled: boolean,
  jobId?: string,
  params?: JobApplicantsParams,
) => {
  return useQuery({
    queryKey: ["job-applicants", jobId, params],
    enabled: enabled && !!jobId,
    queryFn: () => fetchJobApplicants(jobId!, params),
    // Keep the old page visible while paging/sorting the same job; never show another job's list.
    placeholderData: (previous, previousQuery) => (previousQuery?.queryKey[1] === jobId ? previous : undefined),
    retry: false,
  });
};
