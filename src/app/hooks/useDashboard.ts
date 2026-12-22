import { useQuery } from "@tanstack/react-query";
import { axiosGet } from "../lib/api";
import { rangeQuery, type Period } from "../lib/dateRange";
import type { GSkillPerformance } from "../interface/dashboard.interface";

/** Average score per active skill over submitted attempts; null when nobody has been assessed on it. */
export interface GlobalSkillMetric extends Omit<GSkillPerformance, "average_percentage"> {
  average_percentage: number | null;
  questions_answered: number;
}

const fetchGlobalSkillPerformance = async (period?: Period) => {
  const response = await axiosGet(`assessment/global/skills?${rangeQuery(period)}`, true);
  return response as GlobalSkillMetric[];
};

// Custom hook
export const useGlobalSkillPerformance = (period?: Period) => {
  return useQuery({
    queryKey: ["global-skill-performance", period?.from, period?.to], // cache key
    queryFn: ()=>fetchGlobalSkillPerformance(period),
    retry : false,
  });
};

export interface CanAssessMetriRes{
  departments_verified: number,
  assessments_passed: number,
  active_assessments: number,
}


const fetchCandidateAssessmentMetrics = async () => {
  const response = await axiosGet(`assessment/candidate/metrics`, true);
  return response as CanAssessMetriRes;
};


export const useCandidateAssessmentMetrics= (enabled : boolean) => {
  return useQuery({
    queryKey: ["assessment-metrics"], // cache key
    enabled,
    queryFn: ()=>fetchCandidateAssessmentMetrics(),
    retry : false,
  });
};

export interface CandidateAssessmentListRes{
  "assessment_id": string,
  "department": {
    "_id": string,
    "name": string
  },
  "score": string,
  "percentage": number,
  "result": "pass" | "fail",
  "status": 'in_progress' | 'submitted' | 'expired',
  "submitted_at": Date | null,
  "expires_at": "2026-02-10T15:02:11.000Z"
}


const fetchCandidateAssessmentList = async () => {
  const response = await axiosGet(`assessment/candidate`, true);
  return response as CandidateAssessmentListRes[];
};


export const useCandidateAssessmentList= (enabled : boolean) => {
  return useQuery({
    queryKey: ["candidate-assessments"],
    enabled,
    queryFn: ()=>fetchCandidateAssessmentList(),
    retry : false,
  });
};


/** Dashboard tiles. Definitions live in worker-vet-be/src/assessment/dashboard-metrics.ts. */
export interface MetricsRes {
  /** All active candidates (matches the candidate list total). */
  totalCandidates: number,
  candidatesThisMonth: number,
  candidatesLastMonth: number,
  /** All submitted attempts. */
  assessmentsCompleted: number,
  assessmentsThisMonth: number,
  assessmentsLastMonth: number,
  /** Passed ÷ assessed, best submitted attempt per candidate per department, 1 decimal. */
  passRate: number,
  candidatesAssessed: number,
  candidatesPassed: number,
  passRateThisMonth: number | null,
  passRateLastMonth: number | null,
  /** This month's pass rate minus last month's, in percentage points; null when either is unknown. */
  passRateChange: number | null,
  /** Jobs with is_active and not deleted. */
  activeJobsCount: number,
  /** The dates these figures cover, when the server has applied them. */
  period?: { from: string, to: string },
  /** The same figures for the period just before it, when dates were asked for. */
  before?: { totalCandidates: number, passRate: number },
}

const fetchDashboardMetrics = async (period?: Period) => {
  const response = await axiosGet(`assessment/metrics?${rangeQuery(period)}`, true);
  return response as MetricsRes;
};

// Custom hook
export const useDashboardMetrics = (enabled : boolean, period?: Period) => {
  return useQuery({
    queryKey: ["admin-dashboard-metrics", period?.from, period?.to], // cache key
    enabled,
    queryFn: ()=>fetchDashboardMetrics(period),
    retry : false,
  });
};

