import type { Department } from "./settings.interface";

export interface JobSkillRequirement {
  skill: string | { _id: string; skill_name?: string };
  min_pct: number;
}

export interface IJob {
  _id?: string;

  job_title: string;
  job_description: string;

  department: string | Department;

  requirements?: string;
  location?: string;
  salary_range?: string;

  is_active?: boolean;
  application_count?: number;

  is_certified ?: boolean,
  is_applied ?: boolean,

  /** Spec 3: optional per-job requirements (on top of department certification). */
  min_score?: number | null;
  required_skills?: JobSkillRequirement[];

  createdAt?: Date;
  updatedAt?: Date;
}