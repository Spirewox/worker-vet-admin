import { useQuery } from "@tanstack/react-query";
import { axiosGet } from "../lib/api";
import type { Question } from "../interface/question.interface";

/** Spec 3: per-department assessment settings (defaults: 20 / 50% / 3 / 72 h). */
export interface AssessmentSettings {
  question_count: number,
  pass_mark: number,
  max_attempts: number,
  cooldown_hours: number,
}

export interface QBank{
  "department_id": string,
  "department_name": string,
  /** Number of ACTIVE questions in the bank (not the per-attempt count, which is settings.question_count). */
  "question_count": number,
  "settings"?: AssessmentSettings,
  /** Enough active questions for one attempt. */
  "assessment_ready"?: boolean,
}

const fetchQuestionBank = async () => {
  const response = await axiosGet(`departments/by-questions`, true);
  return response as QBank[];
};

// Custom hook
export const useQuestionBank = () => {
  return useQuery({
    queryKey: ["question-bank",], // cache key
    queryFn: ()=>fetchQuestionBank(),
    retry : false,
  });
};

export interface QuestionsByDepartmentResponse {
  department_id: string;
  total: number;
  questions: Question[];
}

const fetchDepartmentQuestions = async (id : string) => {
  const response = await axiosGet(`questions/department/${id}`, true);
  return response as QuestionsByDepartmentResponse;
};

export interface QuestionStat {
  question_id: string;
  question_text: string;
  skill_id: string | null;
  skill_name: string | null;
  time_seconds: number | null;
  scenario_repeats_question: boolean;
  served: number;
  answered: number;
  correct: number;
  percent_correct: number | null;
  average_time_seconds: number | null;
  flag: 'too_hard' | 'too_easy' | null;
}

export interface QuestionStatsResponse {
  department_id: string;
  department_name: string | null;
  total: number;
  flagged: number;
  questions: QuestionStat[];
}

/** Spec 3: difficulty per question (% of candidates who got it right). */
export const useQuestionStats = (departmentId: string, enabled = true) => {
  return useQuery({
    queryKey: ["question-stats", departmentId],
    enabled: !!departmentId && enabled,
    queryFn: async () => (await axiosGet(`questions/stats/department/${departmentId}`, true)) as QuestionStatsResponse,
    retry: false,
  });
};

// Custom hook
export const useDepartmentQuestions = (id : string) => {
  return useQuery({
    queryKey: ["department-questions", id], // cache key
    enabled : !!id,
    queryFn: ()=>fetchDepartmentQuestions(id),
    retry : false,
  });
};


