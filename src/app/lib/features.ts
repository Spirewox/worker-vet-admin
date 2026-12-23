// Feature flags for screens whose backend is not built yet.
// Tested in tests/features.test.ts.
//
// A flag is off unless its backend has shipped (SHIPPED below), VITE_FEATURES names it
// (a comma list, e.g. "training,certificates"), or VITE_FEATURES is "all". With sample data (VITE_USE_MOCKS=true in dev) every flag is on,
// since the sample layer answers every endpoint.
// When a backend ships, its flag goes into VITE_FEATURES for that deployment; once every
// deployment has it, the flag and its checks can be deleted.

/** Each flag, and the backend endpoints it waits for. */
export const FEATURES = {
  interviews: "interviews/*: the Interviews page, interview buttons and dashboard/analytics interview widgets",
  employees: "employees/*: the Employees page, employment records, hire and dismissal",
  training: "training/*: the Training page and course editor",
  imageUpload: "uploads/image: images in course lessons (the editor itself waits for training)",
  certificates: "certificates/*: the Certificates page",
  payments: "payments/*, settings/pricing: the Payments page, revenue analytics, pricing settings",
  auditLog: "audit-logs: the audit log in Settings",
  talentPool: "talent-pool/*: the Talent pool view of Candidates",
  analytics: "analytics/funnel, analytics/trends: trend charts and the hiring funnel",
  jobStats: "jobs/stats: applicant totals on Dashboard and Jobs",
  aiAnalysis: "ai/candidate-analysis: the Analysis pane of a candidate's record",
  aiCourseDraft: "ai/course-draft: AI drafts in the course editor",
  aiQuestionDrafts: "ai/question-drafts: AI question drafts in the question bank, approved by an owner (and settings/ai)",
  candidatePhoneEdit: "PATCH users/candidates/:id: HR adding or changing a candidate's phone",
  candidateRecord: "users/candidates/:id/profile, users/candidates/:id/history: professional profile and courses in a record",
  assessmentConfig: "settings/assessment-config: the global assessment config in Settings",
  jobFields: "employer_name and icon on jobs: the Employer and Icon fields and the Employer filter",
} as const;

export type Feature = keyof typeof FEATURES;

const isFeature = (name: string): name is Feature => Object.prototype.hasOwnProperty.call(FEATURES, name);

/**
 * Flags whose backend has shipped (worker-vet-be, spec 7 S2, S3, S4 and S5): on in every build, so no deployment
 * needs VITE_FEATURES for them. Their flag and checks can be deleted later.
 */
export const SHIPPED: readonly Feature[] = [
  // S2
  "interviews", "employees", "candidatePhoneEdit", "auditLog",
  // S3
  "candidateRecord", "jobStats", "analytics", "talentPool", "assessmentConfig", "imageUpload", "jobFields",
  // S4 (payments stay off: no price is charged or shown)
  "training", "certificates",
  // S5: the AI engine (candidate analysis, course drafts, question drafts, owner AI settings)
  "aiAnalysis", "aiCourseDraft", "aiQuestionDrafts",
];

/** The flags a VITE_FEATURES value turns on, plus the shipped ones. Unknown names are ignored. */
export const parseFeatures = (raw: string | undefined, mocks = false): ReadonlySet<Feature> => {
  const all = Object.keys(FEATURES) as Feature[];
  const names = (raw ?? "").split(",").map((n) => n.trim()).filter(Boolean);
  if (mocks || names.includes("all")) return new Set(all);
  return new Set([...SHIPPED, ...names.filter(isFeature)]);
};

const env = (import.meta as { env?: Record<string, string | boolean | undefined> }).env ?? {};
const on = parseFeatures(
  typeof env.VITE_FEATURES === "string" ? env.VITE_FEATURES : undefined,
  // Sample data is dev only; a production build never counts as mocked.
  env.DEV === true && env.VITE_USE_MOCKS === "true",
);

/** Whether a flag is on in this build. */
export const isOn = (feature: Feature) => on.has(feature);
