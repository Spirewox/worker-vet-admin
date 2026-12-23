// Dev-only mock layer. Installs a custom axios adapter that answers the admin
// endpoints with realistic sample data so the dashboard can be reviewed
// without a backend. Activated only when VITE_USE_MOCKS === "true" (see
// main.tsx). Inert in production.
import axios from "axios";
import type { AxiosResponse, InternalAxiosRequestConfig } from "axios";
import type { AiSettings, CandidateAnalysis, CandidateRecordInput, CourseDraft, CourseDraftInput, QuestionDraft } from "../interface/ai.interface";
import type { CandidateProfile } from "../interface/profile.interface";
import type { RichNode } from "../components/brand/RichContent";
import type { Employee, Interview } from "../interface/hiring.interface";
import { hiringCounts } from "./hiringStats";
import type { AdminLevel } from "./adminLevel";
import type { IJob } from "../interface/job.interface";
import { createHiring } from "./mockHiring";
import { createRecruiting, type SampleCandidate, type SampleQuestion } from "./mockRecruiting";
import { resolveSeries } from "./mockSeries";
import { requirementPoints } from "./requirements";
import cvAda from "./sample/cv-ada.pdf?url";
import cvChidi from "./sample/cv-chidi.pdf?url";

const CV = {
  ada: { filename: "ada-obi-cv.pdf", url: cvAda },
  chidi: { filename: "chidi-umeh-cv.pdf", url: cvChidi },
  // A Word file, to show what happens when a CV cannot be drawn in the page.
  femi: { filename: "femi-cole-cv.docx", url: "https://example.com/femi-cole-cv.docx" },
};

// The lesson's building blocks, for the lessons written here.
const t = (text: string): RichNode => ({ type: "text", text });
const para = (text: string): RichNode => ({ type: "paragraph", content: [t(text)] });
const head = (text: string): RichNode => ({ type: "heading", attrs: { level: 2 }, content: [t(text)] });
const list = (...items: string[]): RichNode => ({ type: "bulletList", content: items.map((i) => ({ type: "listItem", content: [para(i)] })) });
const callout = (kind: "note" | "scenario" | "warning", text: string): RichNode => ({ type: "callout", attrs: { kind }, content: [para(text)] });
const lesson = (...content: RichNode[]): RichNode => ({ type: "doc", content });

// To see the console as another level, run localStorage.setItem("sample-admin-level", "viewer") and load again.
const adminUser = {
  _id: "admin-1",
  full_name: "Admin User",
  email: "admin@workervet.com",
  phone: "+234 800 000 0000",
  role: "admin",
  admin_level: (localStorage.getItem("sample-admin-level") ?? "owner") as AdminLevel,
  status: "active",
};

const departments = [
  { _id: "dept-care", department_name: "Patient care", is_active: true },
  { _id: "dept-ops", department_name: "Operations", is_active: true },
  { _id: "dept-admin", department_name: "Administration", is_active: true },
];

const skills = [
  { _id: "sk-trust", skill_name: "Trust", is_active: true },
  { _id: "sk-integrity", skill_name: "Integrity", is_active: true },
  { _id: "sk-ethics", skill_name: "Ethics", is_active: true },
  { _id: "sk-comm", skill_name: "Communication", is_active: true },
  { _id: "sk-prof", skill_name: "Professionalism", is_active: true },
];

// Question bank keyed by department id.
const questionsByDept: Record<string, Array<Record<string, unknown>>> = {
  "dept-care": [
    { _id: "q-care-1", skill_category: "sk-trust", department: "dept-care", scenario: "A resident asks you not to tell their family about a fall.", question_text: "What is the most appropriate first action?", time_seconds: 30, options: [{ _id: "o1", content: "Agree and keep it private" }, { _id: "o2", content: "Log the incident and follow safeguarding policy" }], correct_option_index: 1 },
    { _id: "q-care-2", skill_category: "sk-comm", department: "dept-care", question_text: "A colleague hands over a task without clear instructions. You should:", time_seconds: 25, options: [{ _id: "o1", content: "Guess and proceed" }, { _id: "o2", content: "Ask clarifying questions first" }], correct_option_index: 1 },
    { _id: "q-care-3", skill_category: "sk-integrity", department: "dept-care", scenario: "You gave a medicine an hour late. Nobody saw.", question_text: "What do you do?", time_seconds: 30, options: [{ _id: "o1", content: "Write down the real time and tell the nurse in charge" }, { _id: "o2", content: "Write down the time it was due" }], correct_option_index: 0 },
    { _id: "q-care-4", skill_category: "sk-ethics", department: "dept-care", scenario: "A resident refuses a wash this morning.", question_text: "What do you do?", time_seconds: 30, options: [{ _id: "o1", content: "Wash them anyway, because it is on the list" }, { _id: "o2", content: "Respect it, offer again later and record it" }], correct_option_index: 1 },
    { _id: "q-care-5", skill_category: "sk-comm", department: "dept-care", scenario: "A relative is upset about a delay.", question_text: "What do you say first?", time_seconds: 30, options: [{ _id: "o1", content: "That you hear them, and what you will do next" }, { _id: "o2", content: "That it is not your shift" }], correct_option_index: 0 },
    { _id: "q-care-6", skill_category: "sk-trust", department: "dept-care", scenario: "You find money on a resident's floor.", question_text: "What do you do?", time_seconds: 30, options: [{ _id: "o1", content: "Put it in the drawer and say nothing" }, { _id: "o2", content: "Give it to them, or log it with a colleague" }], correct_option_index: 1 },
  ],
  "dept-ops": [
    { _id: "q-ops-1", skill_category: "sk-integrity", department: "dept-ops", question_text: "You notice a supplier invoice has been double-counted. You:", time_seconds: 30, options: [{ _id: "o1", content: "Leave it" }, { _id: "o2", content: "Flag it to finance and correct the record" }], correct_option_index: 1 },
    { _id: "q-ops-2", skill_category: "sk-comm", department: "dept-ops", scenario: "A driver will be two hours late.", question_text: "What do you do first?", time_seconds: 30, options: [{ _id: "o1", content: "Tell the customer now and agree a new time" }, { _id: "o2", content: "Wait to see if they catch up" }], correct_option_index: 0 },
    { _id: "q-ops-3", skill_category: "sk-trust", department: "dept-ops", scenario: "A driver asks you to sign for goods that you have not counted.", question_text: "What do you do?", time_seconds: 30, options: [{ _id: "o1", content: "Sign, because they are in a hurry" }, { _id: "o2", content: "Count first, then sign" }], correct_option_index: 1 },
    { _id: "q-ops-4", skill_category: "sk-prof", department: "dept-ops", scenario: "Two urgent orders arrive together.", question_text: "What do you do?", time_seconds: 30, options: [{ _id: "o1", content: "Ask which is needed first and tell both teams" }, { _id: "o2", content: "Do the one that is easier" }], correct_option_index: 0 },
    { _id: "q-ops-5", skill_category: "sk-integrity", department: "dept-ops", scenario: "The stock count is three short.", question_text: "What do you do?", time_seconds: 30, options: [{ _id: "o1", content: "Record three short and look into it" }, { _id: "o2", content: "Change the count to match" }], correct_option_index: 0 },
  ],
  "dept-admin": [
    { _id: "q-admin-1", skill_category: "sk-ethics", department: "dept-admin", question_text: "A visitor asks for another person's records. You:", time_seconds: 20, options: [{ _id: "o1", content: "Share them to help" }, { _id: "o2", content: "Verify authorisation before disclosing" }], correct_option_index: 1 },
    { _id: "q-admin-2", skill_category: "sk-prof", department: "dept-admin", scenario: "A file was put back in the wrong place.", question_text: "What do you do?", time_seconds: 30, options: [{ _id: "o1", content: "Move it and note the correction" }, { _id: "o2", content: "Leave it for the next person" }], correct_option_index: 0 },
    { _id: "q-admin-3", skill_category: "sk-trust", department: "dept-admin", scenario: "A colleague asks for your password to finish a form.", question_text: "What do you do?", time_seconds: 30, options: [{ _id: "o1", content: "Share it once" }, { _id: "o2", content: "Say no and help them get access" }], correct_option_index: 1 },
  ],
};

const transactions = [
  { _id: "t1", reference: "WV-TXN-1001", candidate_name: "Ada Obi", type: "training", description: "Workplace ethics course", amount: 500, status: "success", created_at: "2026-06-12T10:05:00Z" },
  { _id: "t2", reference: "WV-TXN-1002", candidate_name: "Ada Obi", type: "certificate", description: "Patient care certificate", amount: 50, status: "success", created_at: "2026-06-12T10:20:00Z" },
  { _id: "t3", reference: "WV-TXN-1003", candidate_name: "Chidi Umeh", type: "training", description: "Communication course", amount: 500, status: "success", created_at: "2026-06-11T14:00:00Z" },
  { _id: "t4", reference: "WV-TXN-1004", candidate_name: "Bola Eze", type: "certificate", description: "Administration certificate", amount: 50, status: "pending", created_at: "2026-06-11T11:30:00Z" },
  { _id: "t5", reference: "WV-TXN-1005", candidate_name: "Ngozi Ali", type: "certificate", description: "Operations certificate", amount: 50, status: "refunded", created_at: "2026-06-10T08:45:00Z" },
];

const trainingCourses: Record<string, unknown>[] = [
  {
    _id: "course-ethics", title: "Workplace ethics", skill: skills[2],
    description: "Apply fairness, honesty and sound judgment to real workplace situations.",
    price: 500, passMark: 0.67, is_active: true,
    enrollments: 64, completions: 41,
    modules: [
      { _id: "m1", title: "Recognising an ethical dilemma", description: "Spot decisions that affect others.", durationLabel: "6 min", content: lesson(
        para("Most ethical problems at work do not look like one at first. They look like a favour, a shortcut or a small secret."),
        head("Three signs to look for"),
        list("Someone would be harmed or misled if it came out", "You are asked not to write it down", "The rule would be different if another person asked"),
        callout("scenario", "A supplier leaves an envelope on your desk the day before you choose who gets the order. The card says that it is for your birthday."),
        para("Stop, say what you have seen, and ask who should decide. You do not need to be sure that something is wrong before you ask."),
        callout("note", "If you would not want it read out at a team meeting, ask before you do it."),
      ) },
      { _id: "m2", title: "Policy, judgment and escalation", description: "Use the code of conduct, then judgment.", durationLabel: "8 min", videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4" },
    ],
    resources: [{ _id: "r1", label: "Ethics framework (PDF)", url: "#", type: "pdf" }],
    quiz: [{ _id: "q1", question: "A colleague asks you to overlook a small breach. You:", options: ["Agree", "Decline and follow policy"], answerIndex: 1 }],
  },
  {
    _id: "course-comm", title: "Clear communication", skill: skills[3],
    description: "Listen first, confirm understanding and communicate early.",
    price: 500, passMark: 0.67, is_active: true,
    enrollments: 38, completions: 22,
    modules: [
      { _id: "m3", title: "Listening to understand", description: "Reflect back what you heard.", durationLabel: "5 min", videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4" },
    ],
    resources: [],
    quiz: [{ _id: "q2", question: "Best way to confirm a request:", options: ["Assume", "Reflect back and confirm"], answerIndex: 1 }],
  },
];

const certificates: Record<string, unknown>[] = [
  { _id: "c1", certificate_id: "WV-CERT-AB12CD", candidate: { _id: "u1", full_name: "Ada Obi", email: "ada@example.com" }, type: "assessment", title: "Patient care", score: 90, traits: [{ skill_name: "Trust", percentage: 92 }, { skill_name: "Integrity", percentage: 88 }, { skill_name: "Ethics", percentage: 90 }, { skill_name: "Communication", percentage: 88 }], status: "issued", issued_at: "2026-06-12T10:30:00Z" },
  { _id: "c2", certificate_id: "WV-CERT-EF34GH", candidate: { _id: "u2", full_name: "Chidi Umeh", email: "chidi@example.com" }, type: "training", title: "Clear communication", score: 80, traits: [{ skill_name: "Communication", percentage: 80 }], status: "issued", issued_at: "2026-06-11T15:00:00Z" },
  { _id: "c3", certificate_id: "WV-CERT-IJ56KL", candidate: { _id: "u3", full_name: "Ngozi Ali", email: "ngozi@example.com" }, type: "assessment", title: "Operations", score: 76, traits: [{ skill_name: "Integrity", percentage: 82 }, { skill_name: "Professionalism", percentage: 78 }], status: "revoked", issued_at: "2026-06-09T12:00:00Z" },
];

const auditEntries = [
  { _id: "a1", actor: "Admin User", action: "revoked certificate", target: "WV-CERT-IJ56KL", created_at: "2026-06-12T12:00:00Z" },
  { _id: "a2", actor: "Admin User", action: "created training course", target: "Clear communication", created_at: "2026-06-11T13:30:00Z" },
  { _id: "a3", actor: "Admin User", action: "updated pricing", target: "Certificate fee → ₦50", created_at: "2026-06-10T10:15:00Z" },
];

const pricing = { training_price: 500, certificate_price: 50 };

const assessmentConfig = { pass_mark: 70, time_limit: 600, max_attempts: 3, retake_cooldown_hours: 24, validity_days: 365 };

const candidates: SampleCandidate[] = [
  { _id: "u1", full_name: "Ada Obi", email: "ada@example.com", phone: "+234 800 000 0001", target: "dept-care", cv: CV.ada, registered: "2026-05-18T09:00:00Z", location: "Lagos", years_experience: 4, highest_education: "ond", availability: "two_weeks", expected_salary: 280000 },
  { _id: "u2", full_name: "Chidi Umeh", email: "chidi@example.com", phone: "+234 800 000 0002", target: "dept-ops", cv: CV.chidi, registered: "2026-06-09T09:00:00Z", location: "Abuja", years_experience: 7, highest_education: "bachelors", availability: "one_month_plus", expected_salary: 340000 },
  { _id: "u3", full_name: "Ngozi Ali", email: "ngozi@example.com", phone: "", target: "dept-care", cv: null, registered: "2026-05-28T09:00:00Z", location: "Ibadan", years_experience: 2, availability: "immediate" },
  { _id: "u4", full_name: "Femi Cole", email: "femi@example.com", phone: "+234 800 000 0004", target: "dept-care", cv: CV.femi, registered: "2026-06-09T12:00:00Z", location: "Lagos", years_experience: 0 },
];

const admins = [
  { _id: "admin-1", full_name: "Admin User", email: "admin@workervet.com", role: "admin", admin_level: "owner", status: "active", createdAt: "2026-01-10T00:00:00Z" },
  { _id: "admin-2", full_name: "Tunde Bako", email: "tunde@workervet.com", role: "admin", admin_level: "recruiter", status: "active", createdAt: "2026-03-02T00:00:00Z" },
];

const jobsRes: { data: Record<string, any>[]; meta: Record<string, unknown> } = { // eslint-disable-line @typescript-eslint/no-explicit-any
  data: [
    { _id: "job-1", job_title: "Care assistant", job_description: "Support residents with daily care on a rota that includes some weekends.", employer_name: "Sample Residential Home", requirements: "Experience in a care home or home care\nWilling to work some weekends\nAble to write clear handover notes", department: departments[0], location: "Lagos", salary_range: "₦240k - ₦280k", is_active: true, createdAt: "2026-05-28T09:00:00Z" },
    { _id: "job-2", job_title: "Operations coordinator", job_description: "Plan the day's deliveries and keep stock records right.", employer_name: "Sample Wholesale Store", requirements: "Two years in stock, delivery or store work\nComfortable with spreadsheets\nAble to lead a small team", department: departments[1], location: "Abuja", salary_range: "₦300k - ₦340k", is_active: true, createdAt: "2026-06-05T09:00:00Z" },
    { _id: "job-3", job_title: "Records officer", job_description: "File, find and protect confidential records.", requirements: "Careful with private information\nAccurate typing", department: departments[2], location: "Remote", salary_range: "₦200k - ₦240k", is_active: false, createdAt: "2026-04-14T09:00:00Z" },
  ],
  meta: { filters: { department: null, search: null }, limit: 20, page: 1, total: 3, totalPages: 1 },
};

// Counted from the sample jobs, so the totals always agree with the list.
const countJobs = () => ({
  total: jobsRes.data.length,
  active: jobsRes.data.filter((j) => j.is_active).length,
  inactive: jobsRes.data.filter((j) => !j.is_active).length,
  total_applicants: jobsRes.data.reduce((n, j) => n + recruiting().counts(j._id).application_count, 0),
});

// One record for each sample person, so every screen tells the same story.
interface SamplePerson {
  traits: [trait: string, percentage: number | null][];
  tests: { date: string; job_name: string; department_name: string; score: string; percentage: number; result: "pass" | "fail"; skills: { skill_name: string; percentage: number }[] }[];
  applications: { _id: string; job_title: string; employer_name?: string; status: string; applied_at: string }[];
  courses: { _id: string; trait: string; title: string; score: number; completed_at: string }[];
  profile: CandidateProfile | null;
}
const marks = (...xs: [string, number][]) => xs.map(([skill_name, percentage]) => ({ skill_name, percentage }));
const people: Record<string, SamplePerson> = {
  u1: {
    traits: [["Trust", 92], ["Integrity", 88], ["Ethics", 90], ["Communication", 88], ["Professionalism", null]],
    tests: [
      { date: "2026-06-12T10:00:00Z", job_name: "Care assistant", department_name: "Patient care", score: "9/10", percentage: 90, result: "pass", skills: marks(["Trust", 92], ["Integrity", 88], ["Ethics", 90], ["Communication", 88]) },
      { date: "2026-05-20T10:00:00Z", job_name: "", department_name: "Administration", score: "5/10", percentage: 48, result: "fail", skills: marks(["Trust", 60], ["Integrity", 55], ["Ethics", 40], ["Communication", 38]) },
    ],
    applications: [
      { _id: "h1", job_title: "Care assistant", employer_name: "Sample Residential Home", status: "interview", applied_at: "2026-06-10T10:00:00Z" },
      { _id: "h2", job_title: "Records officer", status: "rejected", applied_at: "2026-05-20T09:00:00Z" },
    ],
    courses: [{ _id: "k1", trait: "Ethics", title: "Workplace ethics", score: 100, completed_at: "2026-06-02T15:00:00Z" }],
    profile: {
      headline: "Care assistant with four years in residential and home care", about: "I keep written handover notes for every shift and enjoy showing new starters the work.", phone: "+234 800 000 0001", location: "Lagos", linkedin: "https://www.linkedin.com/in/example", links: [],
      experience: [
        { role: "Care assistant", employer: "Sample Residential Home", from: "March 2023", to: "now", summary: "Personal care and medicine rounds for twelve residents on each shift." },
        { role: "Home carer", employer: "Sample Home Care", from: "January 2021", to: "August 2022", summary: "Six home visits a day." },
      ],
      education: [{ course: "Certificate in Health and Social Care", school: "Sample College", year: "2020" }], cv: CV.ada,
    },
  },
  u2: {
    traits: [["Trust", 71], ["Integrity", 82], ["Ethics", 70], ["Communication", 64], ["Professionalism", 78]],
    tests: [{ date: "2026-06-11T16:30:00Z", job_name: "Operations coordinator", department_name: "Operations", score: "8/10", percentage: 76, result: "pass", skills: marks(["Trust", 71], ["Integrity", 82], ["Communication", 64], ["Professionalism", 78]) }],
    applications: [{ _id: "h3", job_title: "Operations coordinator", employer_name: "Sample Wholesale Store", status: "interview", applied_at: "2026-06-11T17:00:00Z" }],
    courses: [{ _id: "k2", trait: "Communication", title: "Clear communication", score: 80, completed_at: "2026-06-11T18:00:00Z" }],
    profile: { headline: "Operations coordinator", about: "", phone: "+234 800 000 0002", location: "Abuja", linkedin: "", links: [], experience: [{ role: "Operations coordinator", employer: "Sample Wholesale Store", from: "June 2022", to: "now", summary: "Plans the daily delivery schedule for four drivers." }], education: [], cv: CV.chidi },
  },
  u3: {
    traits: [["Trust", 83], ["Integrity", 80], ["Ethics", 79], ["Communication", 86], ["Professionalism", 77]],
    tests: [
      { date: "2026-06-08T10:00:00Z", job_name: "", department_name: "Patient care", score: "8/10", percentage: 84, result: "pass", skills: marks(["Trust", 83], ["Communication", 86]) },
      { date: "2026-05-30T10:00:00Z", job_name: "", department_name: "Administration", score: "8/10", percentage: 79, result: "pass", skills: marks(["Integrity", 80], ["Ethics", 79], ["Professionalism", 77]) },
    ],
    applications: [], courses: [], profile: null,
  },
  u4: {
    traits: [["Trust", 58], ["Integrity", 74], ["Ethics", 71], ["Communication", 52], ["Professionalism", null]],
    tests: [{ date: "2026-06-10T09:00:00Z", job_name: "Care assistant", department_name: "Patient care", score: "6/10", percentage: 62, result: "fail", skills: marks(["Trust", 58], ["Integrity", 74], ["Ethics", 71], ["Communication", 52]) }],
    applications: [{ _id: "h4", job_title: "Care assistant", employer_name: "Sample Residential Home", status: "applied", applied_at: "2026-06-11T10:00:00Z" }],
    courses: [], profile: null,
  },
};
// The two sample employees, who are no longer on the list of candidates.
Object.assign(people, {
  s1: { traits: [["Trust", 83], ["Integrity", 80], ["Ethics", 79], ["Communication", 71], ["Professionalism", 77]], tests: [{ date: "2025-10-02T10:00:00Z", job_name: "Care assistant", department_name: "Patient care", score: "8/10", percentage: 78, result: "pass", skills: marks(["Trust", 83], ["Communication", 71]) }], applications: [{ _id: "h5", job_title: "Care assistant", employer_name: "Sample Residential Home", status: "hired", applied_at: "2025-10-03T10:00:00Z" }], courses: [], profile: null },
  s2: { traits: [["Trust", 72], ["Integrity", 70], ["Ethics", 74], ["Communication", 81]], tests: [{ date: "2025-08-02T10:00:00Z", job_name: "Stock clerk", department_name: "Operations", score: "7/10", percentage: 74, result: "pass", skills: marks(["Trust", 72], ["Integrity", 70], ["Ethics", 74], ["Communication", 81]) }], applications: [{ _id: "h6", job_title: "Stock clerk", employer_name: "Sample Wholesale Store", status: "hired", applied_at: "2025-08-03T10:00:00Z" }], courses: [], profile: null },
} satisfies Record<string, SamplePerson>);
const nameOf = (id: string) => candidates.find((c) => c._id === id)?.full_name ?? "";
const skillsOf = (id: string) => {
  const p = people[id] ?? people.u1;
  const passed = p.tests.filter((x) => x.result === "pass").length;
  return {
    candidate_id: id, candidate_name: nameOf(id), total_assessments: p.tests.length,
    pass_rate: Math.round((passed / p.tests.length) * 100), avg_score: Math.round(p.tests.reduce((n, x) => n + x.percentage, 0) / p.tests.length),
    skills: p.traits.map(([skill_name, percentage]) => ({
      skill_id: skills.find((k) => k.skill_name === skill_name)!._id, skill_name,
      ...(percentage == null ? { message: "Not yet tested" } : { percentage }),
    })),
  };
};

const PASS = 70;
/** What the server would hand to the AI: no name, phone or address. */
const recordFor = (id: string, jobId?: string): CandidateRecordInput => {
  const p = people[id] ?? people.u1;
  const job = jobsRes.data.find((j) => j._id === jobId);
  return {
    traits: p.traits.map(([trait, percentage]) => ({ trait, percentage })),
    tests: p.tests.map((x) => ({ date: x.date, department: x.department_name, percentage: x.percentage, result: x.result, traits: x.skills.map((k) => ({ trait: k.skill_name, percentage: k.percentage })) })),
    applications: p.applications.map((a) => ({ job_title: a.job_title, status: a.status, date: a.applied_at })),
    courses: p.courses.map((c) => ({ trait: c.trait, completed_at: c.completed_at, score: c.score })),
    profile: p.profile && { headline: p.profile.headline, about: p.profile.about, experience: p.profile.experience, education: p.profile.education },
    job: job ? { job_title: job.job_title, job_description: job.job_description, requirements: requirementPoints(job.requirements) } : null,
  };
};
const hasPdf = (id: string) => id === "u1" || id === "u2";

/** What the sample CVs say, by words that a requirement may use. */
const CV_SHOWS: Record<string, Record<string, string>> = {
  u1: { "care home": "The CV lists residential care since March 2023, and home care before it.", handover: "The CV says that they write the handover note at the end of every shift." },
  u2: { stock: "The CV lists stock and delivery work since February 2019.", team: "The CV says that they plan the day for four drivers." },
};

/** Stands in for the AI. Counted from the sample record, and marked as a sample. */
const sampleAnalysis = (id: string, jobId?: string): CandidateAnalysis => {
  const r = recordFor(id, jobId);
  const scored = r.traits.filter((x): x is { trait: string; percentage: number } => x.percentage != null).sort((a, b) => b.percentage - a.percentage);
  const low = scored.filter((x) => x.percentage < PASS);
  const untested = r.traits.filter((x) => x.percentage == null);
  const failed = r.tests.filter((x) => x.result === "fail");
  const passed = r.tests.filter((x) => x.result === "pass");
  const best = scored[0];
  return {
    sample: true,
    summary: `The candidate has taken ${r.tests.length} test${r.tests.length === 1 ? "" : "s"} and passed ${passed.length}. ${best.trait} is their highest trait, at ${best.percentage}%.${low.length ? ` ${low.map((x) => x.trait).join(" and ")} ${low.length === 1 ? "is" : "are"} below the pass mark.` : " Every trait tested is above the pass mark."}`,
    strengths: [
      ...scored.filter((x) => x.percentage >= PASS).slice(0, 2).map((x) => ({ point: `Scores well on ${x.trait.toLowerCase()}`, evidence: `${x.percentage}% in the latest test that covers it.`, source: "tests" as const })),
      ...(passed.length && failed.length ? [{ point: "Improved after a failed test", evidence: `${failed[0].percentage}% in ${failed[0].department}, then ${passed[0].percentage}% in ${passed[0].department}${r.courses.length ? `, with the ${r.courses[0].trait.toLowerCase()} course in between` : ""}.`, source: "history" as const }] : []),
      ...(id === "u1" ? [{ point: "Has done this work before", evidence: "Care assistant since March 2023, with medicine rounds for twelve residents.", source: "cv" as const }] : []),
      ...(id === "u2" ? [{ point: "Has planned deliveries for a team", evidence: "Schedules four drivers a day in the current role.", source: "cv" as const }] : []),
    ],
    checks: [
      ...low.map((x) => ({ point: `${x.trait} is below the pass mark`, evidence: `${x.percentage}%, against ${PASS}%.`, source: "tests" as const })),
      ...untested.map((x) => ({ point: `${x.trait} has not been tested`, evidence: "No test the candidate has taken covers it.", source: "tests" as const })),
      ...(id === "u1" ? [{ point: "A gap between two jobs", evidence: "The CV ends one role in August 2022 and starts the next in March 2023.", source: "cv" as const }] : []),
      ...(hasPdf(id) ? [] : [{ point: "No CV that can be read", evidence: "Work history could not be compared with the tests.", source: "profile" as const }]),
    ],
    requirements: (r.job?.requirements ?? []).map((requirement) => {
      const evidence = Object.entries(CV_SHOWS[id] ?? {}).find(([words]) => requirement.toLowerCase().includes(words))?.[1];
      return { requirement, found: evidence ? "yes" as const : "not found" as const, evidence: evidence ?? "Nothing in the record speaks to this. Ask about it." };
    }),
    questions: [
      { question: "Tell me about a time a colleague asked you to keep something quiet. What did you do?", reason: `Shows how ${(low[0] ?? best).trait.toLowerCase()} looks in practice, beside the test score.` },
      ...(id === "u1" ? [{ question: "What did you do between August 2022 and March 2023?", reason: "The CV does not say." }] : []),
      { question: "How do you hand work over at the end of a shift?", reason: "Handover depends on clear, honest reporting." },
    ],
    training: low.map((x) => ({ trait: x.trait, reason: `Scored ${x.percentage}%. The course ends with questions, and the trait can be tested again.` })),
    read: { cv: hasPdf(id), tests: r.tests.length, applications: r.applications.length, courses: r.courses.length },
    written_at: new Date().toISOString(),
  };
};
// One candidate has an analysis on record already. The others wait to be asked for.
const analyses = new Map<string, CandidateAnalysis>([["u1|", { ...sampleAnalysis("u1"), written_at: new Date(Date.now() - 86_400_000).toISOString() }]]);

const sampleDraft = ({ trait, modules }: CourseDraftInput): CourseDraft => ({
  sample: true,
  title: `${trait} at work`,
  description: `A sample draft on ${trait.toLowerCase()}. The real one is written by AI once the server is connected.`,
  modules: Array.from({ length: modules }, (_, i) => ({
    title: [`What ${trait.toLowerCase()} looks like`, "When it is tested", "Putting it right", "Working with others", "Keeping it up"][i] ?? `Part ${i + 1}`,
    description: "Sample module.", minutes: 4,
    blocks: [
      { kind: "paragraph", text: `This module looks at ${trait.toLowerCase()} in an ordinary working day.`, items: [] },
      { kind: "heading", text: "What to look for", items: [] },
      { kind: "list", text: "", items: ["What was promised", "What was done", "Who was told"] },
      { kind: "scenario", text: "Your shift ends in five minutes. You notice that a record was filled in wrongly this morning, and nobody else has seen it.", items: [] },
      { kind: "note", text: "Say it early. A small correction today is easier than a large one next month.", items: [] },
    ],
  })),
  quiz: [{ question: "You find a mistake in a record that a colleague signed. What do you do first?", options: ["Correct it and say nothing", "Tell the colleague and follow the correction procedure", "Wait to see if anyone notices"], answer_index: 1 }],
});

// The sample layer never calls an AI service: the real AI runs in worker-vet-be (spec 7 S5).

/** Sample AI question drafts, waiting for an owner. */
let questionDrafts: QuestionDraft[] = [];
const sampleQuestionDrafts = (department: string, skill: string, count: number): QuestionDraft[] =>
  Array.from({ length: count }, (_, i) => ({
    _id: `qd-${Date.now()}-${i}`, department, skill_category: skill, status: "draft", created_at: new Date().toISOString(), closest: null, time_seconds: 30,
    scenario: [`A customer pays with a note that looks forged, and the queue is long.`, `A colleague asks you to sign for a delivery you did not check.`, `You find a mistake in a record you signed yesterday.`][i % 3] + (i >= 3 ? ` (sample ${i + 1})` : ""),
    question_text: "What should you do first?",
    options: ["Raise it now with the person in charge", "Carry on and mention it later", "Ask a colleague to deal with it", "Leave it, since nobody noticed"],
    correct_option_index: 0, why: "Sample draft: raising it at once keeps the record honest.",
  }));
const aiSettings: AiSettings = {
  active: "gemini", active_configured: true, env_provider: "gemini", fallback: null, fallback_configured: false,
  providers: [{ name: "gemini", configured: true, model: "gemini-3.5-flash-lite", active: true }, { name: "openai", configured: false, model: "gpt-6.2-sol", active: false }, { name: "anthropic", configured: false, model: "claude-opus-5-6", active: false }],
  usage_30_days: [],
};

const talents = [
  {
    _id: "u1", full_name: "Ada Obi", email: "ada@example.com", phone: "+234 800 000 0001", cv: CV.ada,
    certified_departments: [{ department_id: "dept-care", department_name: "Patient care", score: 90, date: "2026-06-12T10:00:00Z" }],
    avg_score: 69, pass_rate: 50, assessments_taken: 2, last_active: "2026-06-12T10:00:00Z", shortlisted: true,
    top_skills: [{ skill_name: "Trust", percentage: 92 }, { skill_name: "Ethics", percentage: 90 }, { skill_name: "Communication", percentage: 88 }],
  },
  {
    _id: "u2", full_name: "Chidi Umeh", email: "chidi@example.com", phone: "+234 800 000 0002", cv: CV.chidi,
    certified_departments: [{ department_id: "dept-ops", department_name: "Operations", score: 76, date: "2026-06-11T16:30:00Z" }],
    avg_score: 76, pass_rate: 100, assessments_taken: 1, last_active: "2026-06-11T16:30:00Z", shortlisted: false,
    top_skills: [{ skill_name: "Integrity", percentage: 82 }, { skill_name: "Professionalism", percentage: 78 }],
  },
  {
    _id: "u3", full_name: "Ngozi Ali", email: "ngozi@example.com", phone: "", cv: null,
    certified_departments: [
      { department_id: "dept-care", department_name: "Patient care", score: 84, date: "2026-06-08T10:00:00Z" },
      { department_id: "dept-admin", department_name: "Administration", score: 79, date: "2026-05-30T10:00:00Z" },
    ],
    avg_score: 82, pass_rate: 100, assessments_taken: 2, last_active: "2026-06-08T10:00:00Z", shortlisted: false,
    top_skills: [{ skill_name: "Communication", percentage: 86 }, { skill_name: "Trust", percentage: 83 }],
  },
];

const talentStats = { total: talents.length, certified: 4, avg_score: 76, top_department: "Patient care" };

// These records were written around one day. Move every timestamp by the same
// number of days so the newest are recent whenever the app is opened.
const SAMPLE_DAY = Date.UTC(2026, 5, 12);
const shiftDays = Math.floor((Date.now() - SAMPLE_DAY) / 86_400_000) - 1;
const ISO = /^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/;
const recent = (value: unknown): unknown => {
  if (typeof value === "string" && ISO.test(value))
    return new Date(new Date(value).getTime() + shiftDays * 86_400_000).toISOString();
  if (Array.isArray(value)) return value.map(recent);
  if (value && typeof value === "object")
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, recent(v)]));
  return value;
};

// A short wait, so the loading states can be seen. A page in the background
// slows its timers, so there it does not wait.
const pause = (ms: number) => new Promise<void>((done) => { if (document.visibilityState === "visible") setTimeout(done, ms); else done(); });

const parse = (config: InternalAxiosRequestConfig) => {
  const url = config.url || "";
  return {
    method: (config.method || "get").toLowerCase(),
    path: url.replace(/^https?:\/\/[^/]+/, "").split("?")[0].replace(/^\/+/, "").replace(/\/+$/, ""),
    params: new URLSearchParams(url.split("?")[1] || ""),
  };
};

// Both are built on the first request, once every list they read is there.
const log = (action: string, target: string) => { auditEntries.unshift({ _id: `a-${++made}`, actor: adminUser.full_name, action, target, created_at: new Date().toString() }); };
let recruited: ReturnType<typeof createRecruiting> | undefined;
const recruiting = () => (recruited ??= createRecruiting({
  candidates, departments, skills, log,
  date: (iso) => recent(iso) as string,
  jobs: () => jobsRes.data as IJob[],
  tests: (id) => recent(people[id]?.tests ?? []) as SamplePerson["tests"],
  traits: (id) => people[id]?.traits ?? [],
  applied: (id) => people[id]?.applications ?? [],
  questions: (id) => (questionsByDept[id] ?? []) as unknown as SampleQuestion[],
  viewer: () => ({ _id: adminUser._id, name: adminUser.full_name, level: adminUser.admin_level }),
}));
let hiring: ReturnType<typeof createHiring> | undefined;
const startHiring = () => createHiring({
  person: (id) => { const c = candidates.find((x) => x._id === id); return c && { _id: c._id, full_name: c.full_name, email: c.email, phone: c.phone }; },
  job: (id) => { const j = jobsRes.data.find((x) => x._id === id); return j && { _id: j._id, job_title: j.job_title, employer_name: j.employer_name }; },
  traits: (id) => (people[id]?.traits ?? []).map(([trait, percentage]) => ({ trait, percentage })),
  setStage: (id, stage, job) => recruiting().setStage(id, stage, job),
  log,
  viewer: () => ({ name: adminUser.full_name, owner: adminUser.admin_level === "owner" }),
});

const answer = (config: InternalAxiosRequestConfig) => {
  const { method, path, params } = parse(config);
  const hired = (hiring ??= startHiring())(method, path, params, method === "get" ? {} : read(config));
  if (hired !== undefined) return structuredClone(hired);
  // Dates here are moved on when they are read, so only the sample ones are moved.
  const found = recruiting().answer(method, path, params, method === "get" ? {} : read(config));
  if (found !== undefined) return structuredClone(found);
  if (path === "analytics/funnel") {
    // The last stages are counted from the interviews and employees, so the chart and those pages agree.
    const of = <T,>(area: string) => (hiring!("get", area, new URLSearchParams(), {}) as { data: T[] }).data;
    const c = hiringCounts(of<Interview>("interviews"), of<Employee>("employees"), { from: params.get("from") ?? undefined, to: params.get("to") ?? undefined });
    return (resolveSeries(path, params) as { stage: string; count: number }[]).flatMap((s) => (s.stage === "Hired" ? [{ stage: "Interviewed", count: c.interviewed }, { stage: "Hired", count: c.hired }] : [s]));
  }
  return (method === "get" ? resolveSeries(path, params) : undefined) ?? recent(resolve(config));
};

const EMPTY_PROFILE: CandidateProfile = { headline: "", about: "", phone: "", location: "", linkedin: "", links: [], experience: [], education: [] };

// Writes are kept until the page is loaded again, so what you add, you see.
const read = (config: InternalAxiosRequestConfig): Record<string, unknown> => {
  try { return typeof config.data === "string" ? JSON.parse(config.data) : (config.data ?? {}); } catch { return {}; }
};
const change = (list: Record<string, unknown>[], id: string, method: string, patch: Record<string, unknown>) => {
  const i = list.findIndex((x) => x._id === id);
  if (i < 0) return;
  if (method === "delete") list.splice(i, 1); else Object.assign(list[i], patch);
};
let made = 0;
const refused = (status: number, message: string) => Object.assign(new Error(message), { isAxiosError: true, response: { status, data: { message } } });
const store = (method: string, path: string, config: InternalAxiosRequestConfig): unknown => {
  const body = read(config);
  const [area, id, action] = path.split("/");
  const _id = `new-${++made}`;
  if (area === "users" && id === "candidates" && action && method === "patch") {
    const phone = String(body.phone ?? "");
    const holders = [...candidates, ...talents];
    for (const p of holders) if (p._id === action) p.phone = phone;
    const profile = people[action]?.profile;
    if (profile) profile.phone = phone;
  } else if (area === "jobs" && id !== "applications") {
    const patch = { ...body, ...(body.department ? { department: departments.find((d) => d._id === body.department) ?? body.department } : {}) };
    if (method === "post") { jobsRes.data.unshift({ _id, is_active: true, createdAt: new Date().toString(), ...patch }); return { _id }; }
    change(jobsRes.data, id, method, patch);
  } else if (area === "users" && (id === "admin" || method === "delete")) {
    if (adminUser.admin_level !== "owner") throw refused(403, "Only an owner can change admins.");
    if (method === "post") { admins.push({ _id, full_name: String(body.full_name), email: String(body.email), role: "admin", admin_level: body.admin_level as AdminLevel, status: "active", createdAt: new Date().toString() }); return { _id }; }
    change(admins, method === "delete" ? id : action, method, body);
  } else if (area === "training") {
    const patch = { ...body, ...(body.skill ? { skill: skills.find((k) => k._id === body.skill) ?? body.skill } : {}) };
    if (method === "post") { trainingCourses.unshift({ _id, enrollments: 0, completions: 0, ...patch }); return { _id }; }
    change(trainingCourses, id, method, patch);
  } else if (area === "question" || area === "questions") {
    const add = (q: Record<string, unknown>, own: string) => {
      const options = (q.options as { _id?: string; content: string }[]).map((o, i) => ({ ...o, _id: o._id ?? `${own}-o${i + 1}` }));
      (questionsByDept[String(q.department)] ??= []).unshift({ ...q, _id: own, options });
    };
    if (method === "post") {
      if (id === "bulk") (body as unknown as Record<string, unknown>[]).forEach((q, i) => add(q, `${_id}-${i + 1}`)); else add(body, _id);
      return { _id };
    }
    // An edit can move a question to another department.
    const home = Object.keys(questionsByDept).find((d) => questionsByDept[d].some((q) => q._id === id));
    if (home && method === "patch" && body.department && body.department !== home) { change(questionsByDept[home], id, "delete", {}); add(body, id); }
    else if (home) change(questionsByDept[home], id, method, body);
  } else if (area === "certificates" && action === "revoke") change(certificates, id, "patch", { status: "revoked" });
  else if (area === "talent-pool" && action === "shortlist") change(talents, id, "patch", { shortlisted: method === "post" });
  else if (path === "settings/pricing") Object.assign(pricing, body);
  else if (path === "settings/assessment-config") Object.assign(assessmentConfig, body);
  return { success: true };
};

/** The answers that take time: the AI, and saving a picture. */
const slow = async (config: InternalAxiosRequestConfig): Promise<unknown> => {
  const { method, path, params } = parse(config);
  const saved = path.match(/^ai\/candidate-analysis\/([^/]+)$/);
  if (method === "get" && saved) return analyses.get(`${saved[1]}|${params.get("job_id") ?? ""}`) ?? "";
  if (method === "get" && path === "ai/question-drafts") return { data: questionDrafts.filter((d) => !params.get("department") || d.department === params.get("department")) };
  if (method === "get" && path === "settings/ai") return aiSettings;
  if (method === "patch" && path === "settings/ai") {
    const provider = (read(config) as { provider: AiSettings["active"] }).provider;
    aiSettings.active = provider;
    aiSettings.providers = aiSettings.providers.map((p) => ({ ...p, active: p.name === provider }));
    return aiSettings;
  }
  const decided = path.match(/^ai\/question-drafts\/([^/]+)(\/approve)?$/);
  if (decided && (method === "delete" || (method === "post" && decided[2]))) {
    questionDrafts = questionDrafts.filter((d) => d._id !== decided[1]);
    return { draft_id: decided[1], status: method === "delete" ? "discarded" : "approved" };
  }
  if (path === "users/candidates/export") return new Blob([recruiting().csv(params)], { type: "text/csv" });
  if (method !== "post") return undefined;
  if (path === "ai/candidate-analysis") {
    const { candidate_id, job_id } = read(config) as { candidate_id: string; job_id?: string };
    await pause(1800);
    const written = sampleAnalysis(candidate_id, job_id);
    analyses.set(`${candidate_id}|${job_id ?? ""}`, written);
    return written;
  }
  if (path === "ai/course-draft") {
    const input = read(config) as unknown as CourseDraftInput;
    return (await pause(1800), sampleDraft(input));
  }
  if (path === "ai/question-drafts") {
    const { department, skill, count } = read(config) as { department: string; skill: string; count: number };
    await pause(1500);
    const written = sampleQuestionDrafts(department, skill, count);
    questionDrafts = [...written, ...questionDrafts];
    return { data: written, duplicates_skipped: 0, asked: count };
  }
  if (path === "uploads/image" && config.data instanceof FormData) {
    const file = config.data.get("file") as File;
    const secure_url = await new Promise<string>((done) => { const r = new FileReader(); r.onload = () => done(String(r.result)); r.readAsDataURL(file); });
    return { secure_url, file_name: file.name };
  }
  return undefined;
};

const resolve = (config: InternalAxiosRequestConfig): unknown | undefined => {
  const { method, path, params } = parse(config);

  if (method !== "get") return store(method, path, config);

  if (path === "auth/admin/whoami") return { data: adminUser };
  if (/^assessment\/candidate\/[^/]+\/skills$/.test(path)) return skillsOf(path.split("/")[2]);
  if (/^assessment\/history\/[^/]+$/.test(path)) return (people[path.split("/")[2]] ?? people.u1).tests;

  if (path === "payments/transactions") {
    const t = params.get("type"); const s = params.get("status");
    let list = transactions;
    if (t) list = list.filter((x) => x.type === t);
    if (s) list = list.filter((x) => x.status === s);
    return { data: list };
  }

  const person = path.match(/^users\/candidates\/([^/]+)\/(profile|history)$/);
  if (person) {
    const p = people[person[1]];
    if (!p) return person[2] === "profile" ? { ...EMPTY_PROFILE } : { applications: [], courses: [] };
    return person[2] === "history" ? { applications: p.applications, courses: p.courses } : p.profile ?? { ...EMPTY_PROFILE, cv: candidates.find((c) => c._id === person[1])?.cv };
  }
  if (path === "talent-pool/stats") return talentStats;
  if (path === "talent-pool") {
    const dept = params.get("department");
    const skill = params.get("skill");
    const minScore = Number(params.get("min_score") || 0);
    const shortlisted = params.get("shortlisted") === "true";
    const search = (params.get("search") || "").toLowerCase();
    const sort = params.get("sort") || "avg_score";
    let list = talents.slice();
    if (dept) list = list.filter((t) => t.certified_departments.some((d) => d.department_id === dept));
    if (skill) list = list.filter((t) => t.top_skills.some((s) => s.skill_name === skill));
    if (minScore) list = list.filter((t) => t.avg_score >= minScore);
    if (shortlisted) list = list.filter((t) => t.shortlisted);
    if (search) list = list.filter((t) => t.full_name.toLowerCase().includes(search) || t.email.toLowerCase().includes(search));
    if (sort === "pass_rate") list.sort((a, b) => b.pass_rate - a.pass_rate);
    else if (sort === "recent") list.sort((a, b) => new Date(b.last_active).getTime() - new Date(a.last_active).getTime());
    else list.sort((a, b) => b.avg_score - a.avg_score);
    return { data: list, meta: { page: 1, limit: list.length, total: list.length, totalPages: 1 } };
  }

  if (path === "training") return { data: trainingCourses };
  if (path === "certificates") return { data: certificates };
  if (path === "audit-logs") return { data: auditEntries };
  if (path === "settings/pricing") return pricing;
  if (path === "settings/assessment-config") return assessmentConfig;

  if (path === "skills") return skills;

  const deptQ = path.match(/^questions\/department\/(.+)$/);
  if (deptQ) {
    const id = decodeURIComponent(deptQ[1]);
    const dept = departments.find((d) => d._id === id);
    return {
      department_id: id,
      department_name: dept?.department_name ?? "",
      total: (questionsByDept[id] ?? []).length,
      questions: (questionsByDept[id] ?? []).map((q) => ({
        ...q,
        skill_category: skills.find((k) => k._id === q.skill_category),
        correct_option_id: (q.options as { _id: string }[])[q.correct_option_index as number]?._id,
      })),
    };
  }
  if (path === "users/admins") return admins;

  if (path === "jobs/stats") return countJobs();
  if (path === "jobs") {
    const search = (params.get("search") || "").toLowerCase();
    const dept = params.get("department") || "";
    let list = jobsRes.data;
    if (search) list = list.filter((j) => j.job_title.toLowerCase().includes(search));
    if (dept) list = list.filter((j) => j.department._id === dept);
    if (params.get("job")) list = list.filter((j) => j._id === params.get("job"));
    return { data: list.map((j) => ({ ...j, ...recruiting().counts(j._id) })), meta: { ...jobsRes.meta, total: list.length, totalPages: 1 } };
  }

  return undefined;
};

export const installMockApi = () => {
  axios.defaults.adapter = async (config): Promise<AxiosResponse> => {
    const data = (await slow(config as InternalAxiosRequestConfig)) ?? answer(config as InternalAxiosRequestConfig);
    const base = { headers: config.headers, config: config as InternalAxiosRequestConfig, request: {} };
    if (data === undefined) {
      return Promise.reject({ response: { status: 404, data: { message: "Not mocked" }, ...base }, isAxiosError: true, config });
    }
    await pause(600);
    return { data, status: 200, statusText: "OK", ...base } as AxiosResponse;
  };
  console.info("[mockApi] installed — serving sample admin data");
};
