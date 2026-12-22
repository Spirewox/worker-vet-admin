import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { CandidateAnalysis } from "../interface/ai.interface";
import type { CandidateProfile } from "../interface/profile.interface";
import { axiosGet, axiosPost } from "../lib/api";
import { isOn } from "../lib/features";

/** What the candidate has written about their own work. */
export const useCandidateProfile = (id: string) => useQuery({
  queryKey: ["candidate-profile", id],
  enabled: !!id && isOn("candidateRecord"),
  queryFn: async () => ((await axiosGet(`users/candidates/${id}/profile`, true)) ?? null) as CandidateProfile | null,
  retry: false,
});

export interface CandidateHistory {
  applications: { _id: string; job_title: string; employer_name?: string; status: string; applied_at: string }[];
  courses: { _id: string; trait: string; title: string; score: number; completed_at: string }[];
}
/** The jobs they applied for and the courses they finished. */
export const useCandidateHistory = (id: string) => useQuery({
  queryKey: ["candidate-history", id],
  enabled: !!id && isOn("candidateRecord"),
  queryFn: async () => (await axiosGet(`users/candidates/${id}/history`, true)) as CandidateHistory,
  retry: false,
});

/** The analysis on record, if one was written. For one job, or in general. */
export const useCandidateAnalysis = (id: string, jobId?: string) => {
  const cache = useQueryClient();
  const key = ["candidate-analysis", id, jobId ?? ""];
  const saved = useQuery({
    queryKey: key,
    enabled: !!id && isOn("aiAnalysis"),
    queryFn: async () => ((await axiosGet(`ai/candidate-analysis/${id}${jobId ? `?job_id=${jobId}` : ""}`, true)) || null) as CandidateAnalysis | null,
    retry: false,
  });
  const write = useMutation({
    mutationFn: async () => (await axiosPost("ai/candidate-analysis", { candidate_id: id, job_id: jobId }, true)) as CandidateAnalysis,
    onSuccess: (data) => cache.setQueryData(key, data),
  });
  return { saved, write };
};
