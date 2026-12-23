import type { CandidateProfile } from "./profile.interface";

/** Where a point in the analysis comes from. */
export type AnalysisSource = "cv" | "tests" | "history" | "profile";
export interface AnalysisPoint { point: string; evidence: string; source: AnalysisSource }

/** What the AI writes about one candidate. It never recommends hiring or not. */
export interface CandidateAnalysis {
  summary: string;
  strengths: AnalysisPoint[];
  checks: AnalysisPoint[];
  /** Only when the candidate was opened from a job. */
  requirements: { requirement: string; found: "yes" | "partly" | "not found"; evidence: string }[];
  questions: { question: string; reason: string }[];
  training: { trait: string; reason: string }[];
  /** What was read to write it. */
  read: { cv: boolean; tests: number; applications: number; courses: number };
  written_at: string;
  /** Set on example answers, so they are never taken for real ones. */
  sample?: boolean;
}

/** The record the analysis is written from. It carries no name, phone or address. */
export interface CandidateRecordInput {
  traits: { trait: string; percentage: number | null }[];
  tests: { date: string; department: string; percentage: number; result: "pass" | "fail"; traits: { trait: string; percentage: number }[] }[];
  applications: { job_title: string; status: string; date: string }[];
  courses: { trait: string; completed_at: string; score: number }[];
  profile?: Pick<CandidateProfile, "headline" | "about" | "experience" | "education"> | null;
  job?: { job_title: string; job_description: string; requirements: string[] } | null;
}

export interface CourseDraftInput {
  trait: string;
  /** Who it is for and what to cover, in the author's own words. */
  notes: string;
  modules: number;
}
export type DraftBlockKind = "heading" | "paragraph" | "list" | "note" | "scenario" | "warning";
export interface CourseDraft {
  title: string;
  description: string;
  modules: { title: string; description: string; minutes: number; blocks: { kind: DraftBlockKind; text: string; items: string[] }[] }[];
  quiz: { question: string; options: string[]; answer_index: number }[];
  sample?: boolean;
}

/** A lesson in the course editor's rich-content JSON, built on the server from a module's blocks. */
export interface DraftLesson { type: "doc"; content?: unknown[] }
/** What `POST ai/course-draft` returns: each module also carries its lesson in the editor format. */
export type ServerCourseDraft = Omit<CourseDraft, "modules"> & { modules: (CourseDraft["modules"][number] & { content?: DraftLesson })[] };

/** An AI-written question waiting for an owner (`ai/question-drafts`). Never shown to candidates. */
export interface QuestionDraft {
  _id: string;
  department: string;
  skill_category: string;
  scenario: string;
  question_text: string;
  options: string[];
  correct_option_index: number;
  time_seconds: number;
  /** The AI's reason for the right answer, for the reviewer. */
  why: string;
  /** The closest question already in the bank, when fairly similar. */
  closest: { id?: string; similarity: number } | null;
  status: "draft" | "approved" | "discarded";
  created_at: string;
}
export interface QuestionDraftsWritten { data: QuestionDraft[]; duplicates_skipped: number; asked: number }

export type AiProviderName = "gemini" | "openai" | "anthropic";
/** `GET settings/ai` (owner). It never holds a key. */
export interface AiSettings {
  active: AiProviderName;
  active_configured: boolean;
  env_provider: AiProviderName;
  fallback: AiProviderName | null;
  fallback_configured: boolean;
  providers: { name: AiProviderName; configured: boolean; model: string; active: boolean }[];
  usage_30_days: { feature: string; provider: string; calls: number; failures: number; input_tokens: number; output_tokens: number; avg_latency_ms: number }[];
}
