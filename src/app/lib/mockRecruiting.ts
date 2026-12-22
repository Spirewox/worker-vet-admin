// Sample answers for candidates, applications, tests and invitations. Part of
// the dev-only mock layer. It keeps the server's rules (worker-vet-be), so a
// screen that works here asks the server for the right thing.
import type { AdminLevel } from "./adminLevel";
import type { AnswerReviewRow, CandidateApplication, CandidateAttempt, CandidateRow, PipelineStatus } from "../hooks/useCandidates";
import type { AdminInvitation, InvitationStatus, InviteResult } from "../hooks/useInvitations";
import type { JobApplicant } from "../hooks/useJobs";
import type { AssessmentSettings } from "../hooks/useQuestionQueries";
import type { IJob } from "../interface/job.interface";
import type { CandidateProfileFacts } from "./candidateProfile";
import { isBetween } from "./filters.ts";
import { MOVES, STAGES } from "./pipeline.ts";

interface Named { _id: string; department_name: string }
export interface SampleTest { date: string; department_name: string; percentage: number; result: "pass" | "fail"; skills: { skill_name: string; percentage: number }[] }
export interface SampleQuestion { _id: string; skill_category: string; scenario?: string; question_text: string; time_seconds: number; options: { _id: string; content: string }[]; correct_option_index: number }
export type SampleCandidate = CandidateProfileFacts & { _id: string; full_name: string; email: string; phone: string; cv: { filename: string; url: string } | null; target: string; registered: string };
export interface RecruitingWorld {
  candidates: SampleCandidate[];
  departments: Named[];
  skills: { _id: string; skill_name: string }[];
  jobs: () => IJob[];
  tests: (candidate: string) => SampleTest[];
  traits: (candidate: string) => [string, number | null][];
  /** What each person applied for, by the job's title. A new stage is written back to it. */
  applied: (candidate: string) => { _id: string; job_title: string; status: string; applied_at: string }[];
  questions: (department: string) => SampleQuestion[];
  viewer: () => { _id: string; name: string; level: AdminLevel };
  log: (action: string, target: string) => void;
  /** Moves a sample date on, so that the newest are always recent. */
  date: (iso: string) => string;
}
type Body = Record<string, unknown>;

const refuse = (status: number, message: string): never => {
  throw Object.assign(new Error(message), { isAxiosError: true, response: { status, data: { message } } });
};
const DAY = 86_400_000, OPEN_DAYS = 14;
const DEFAULTS: AssessmentSettings = { question_count: 20, pass_mark: 50, max_attempts: 3, cooldown_hours: 72 };
const paged = <T,>(all: T[], params: URLSearchParams) => {
  const page = Math.max(1, Number(params.get("page")) || 1), limit = Math.max(1, Number(params.get("limit")) || 20);
  return { data: all.slice((page - 1) * limit, page * limit), meta: { page, limit, total: all.length, totalPages: Math.max(1, Math.ceil(all.length / limit)) } };
};
const found = (params: URLSearchParams, ...words: (string | null | undefined)[]) => {
  const find = params.get("search")?.trim().toLowerCase();
  return !find || words.some((w) => w?.toLowerCase().includes(find));
};

export const createRecruiting = (world: RecruitingWorld) => {
  let made = 0;
  const id = (kind: string) => `${kind}-${++made}`;
  const now = () => new Date().toISOString();
  const ago = (days: number) => new Date(Date.now() - days * DAY).toISOString();
  const me = () => { const v = world.viewer(); return { _id: v._id, full_name: v.name }; };
  const mayHire = () => { if (world.viewer().level === "viewer") refuse(403, "Your account can read this, not change it."); };
  const mayOwn = () => { if (world.viewer().level !== "owner") refuse(403, "Only an owner can change this."); };

  const settings: Record<string, AssessmentSettings> = {};
  const rules = (department: string) => (settings[department] ??= { ...DEFAULTS, question_count: 5, pass_mark: 70 });
  const isReady = (department: string) => world.questions(department).length >= rules(department).question_count;
  const departmentOf = (job: IJob) => (typeof job.department === "string" ? job.department : job.department?._id);
  const nameOf = (department?: string) => world.departments.find((d) => d._id === department)?.department_name ?? null;
  const job = (jobId: unknown) => world.jobs().find((j) => j._id === jobId);
  const person = (who: unknown) => world.candidates.find((c) => c._id === who) ?? refuse(404, "This candidate is not on record.");
  const traits = (who: string) => world.traits(who).map(([skill_name, percentage]) => ({ skill_id: world.skills.find((s) => s.skill_name === skill_name)?._id ?? skill_name, skill_name, percentage }));

  // ---- Tests ----
  const attempts = (who: string): (CandidateAttempt & { department_id: string; test: SampleTest })[] => world.tests(who).map((t, i) => {
    const department_id = world.departments.find((d) => d.department_name === t.department_name)?._id ?? "";
    const asked = world.questions(department_id).length;
    const rushed = who === "u4";
    return {
      _id: `at-${who}-${i}`, department_id, department_name: t.department_name, status: "submitted", result: t.result, percentage: t.percentage, total_score: Math.round((asked * t.percentage) / 100), max_score: asked,
      started_at: t.date, submitted_at: t.date, time_taken_seconds: rushed ? 71 : 184, pass_mark: 70, can_review: true, test: t,
      integrity: rushed ? { recorded: true, tab_switches: 4, blur_count: 5, paste_attempts: 0, flagged: true, reasons: ["Switched tab 4 times"] } : { recorded: true, tab_switches: 0, blur_count: 1, paste_attempts: 0, flagged: false, reasons: [] },
    };
  });
  const best = (who: string, department?: string) => {
    const taken = attempts(who).filter((a) => !department || a.department_id === department);
    return { taken, top: [...taken].sort((a, b) => b.percentage! - a.percentage!)[0] as ReturnType<typeof attempts>[number] | undefined };
  };
  const answers = (attempt: string) => {
    const [, who] = attempt.split("-");
    const a = attempts(who).find((x) => x._id === attempt) ?? refuse(404, "This test is not on record.");
    const bank = world.questions(a.department_id);
    const right = Math.round((bank.length * a.percentage!) / 100);
    const rows: AnswerReviewRow[] = bank.map((q, i) => {
      const ok = i < right, correct = q.options[q.correct_option_index], chosen = ok ? correct : q.options.find((o) => o !== correct)!;
      const skill = world.skills.find((s) => s._id === q.skill_category);
      return {
        number: i + 1, question_id: q._id, scenario: q.scenario ?? null, question_text: q.question_text, options: q.options.map((o) => ({ option_id: o._id, content: o.content })), answered: true,
        selected_option_id: chosen._id, selected_option_text: chosen.content, correct_option_id: correct._id, correct_option_text: correct.content, is_correct: ok,
        skill_id: skill?._id ?? null, skill_name: skill?.skill_name ?? null, time_seconds: q.time_seconds, time_spent_seconds: 8 + ((i * 7) % 15), late: false,
      };
    });
    const c = person(who);
    const { test: _test, department_id, department_name, ...rest } = a; void _test;
    return { attempt: { ...rest, candidate: { _id: c._id, full_name: c.full_name, email: c.email }, department: { _id: department_id, department_name } }, answers: rows, skills: [], totals: { questions: rows.length, answered: rows.length, correct: right } };
  };

  // ---- Applications ----
  interface Application extends Omit<CandidateApplication, "job"> { who: string; jobId: string; entry?: { status: string } }
  const applications: Application[] = world.candidates.flatMap((c) => world.applied(c._id).flatMap((h) => {
    const j = world.jobs().find((x) => x.job_title === h.job_title);
    if (!j?._id) return [];
    const status = h.status as PipelineStatus, day = world.date(h.applied_at);
    return [{
      _id: h._id, who: c._id, jobId: j._id, status, source: "direct" as const, createdAt: day, updatedAt: day, entry: h, notes: [],
      status_history: [{ status: "applied" as const, at: day, note: null, by_admin: null }, ...(status === "applied" ? [] : [{ status, at: day, note: null, by_admin: { _id: "admin-2", full_name: "Tunde Bako" } }])],
    }];
  }));
  const put = (a: Application, status: PipelineStatus, note: string | null = null) => {
    if (!MOVES[a.status].includes(status)) refuse(400, `An application cannot go from ${a.status} to ${status}.`);
    a.status = status;
    a.updatedAt = now();
    a.status_history = [...a.status_history, { status, at: a.updatedAt, note, by_admin: me() }];
    if (a.entry) a.entry.status = status;
  };
  const shown = ({ who: _who, jobId, entry: _entry, ...a }: Application): CandidateApplication => {
    void _who; void _entry;
    const j = job(jobId);
    return { ...a, job: j ? { _id: jobId, job_title: j.job_title, is_active: j.is_active !== false, department_id: departmentOf(j), department_name: nameOf(departmentOf(j)) } : null };
  };
  /** Moves someone's application for one job after an interview or a hire. A hire passes through the offer. */
  const setStage = (who: string, stage: PipelineStatus, jobId?: string) => {
    const a = jobId && applications.find((x) => x.who === who && x.jobId === jobId);
    if (!a || a.status === stage) return;
    if (stage === "hired") for (const step of ["interview", "offer"] as const) if (a.status !== "offer" && MOVES[a.status].includes(step)) put(a, step);
    if (MOVES[a.status].includes(stage)) put(a, stage);
  };
  const gaps = (who: string, j: IJob) => {
    const asks = (j.required_skills ?? []).map((r) => ({ skill: typeof r.skill === "string" ? r.skill : r.skill._id, min: r.min_pct }));
    if (!j.min_score && !asks.length) return null;
    const { top } = best(who, departmentOf(j)), has = traits(who);
    return [
      ...(j.min_score && (top?.percentage ?? 0) < j.min_score ? [`Scored ${top?.percentage ?? 0}%, needs ${j.min_score}%`] : []),
      ...asks.flatMap(({ skill, min }) => { const t = has.find((x) => x.skill_id === skill); return (t?.percentage ?? 0) < min ? [`${t?.skill_name ?? "A trait"} ${t?.percentage ?? 0}%, needs ${min}%`] : []; }),
    ];
  };
  const applicants = (jobId: string, params: URLSearchParams) => {
    const j = job(jobId) ?? refuse(404, "This job is not on record.");
    const all: JobApplicant[] = applications.filter((a) => a.jobId === jobId).map((a) => {
      const c = person(a.who), { taken, top } = best(a.who, departmentOf(j)), short = gaps(a.who, j);
      return {
        _id: a._id, status: a.status, source: a.source, is_certified: top?.result === "pass", createdAt: a.createdAt, updatedAt: a.updatedAt, rank: null, best_score: top?.percentage ?? null, best_result: top?.result ?? null,
        best_attempt_id: top?._id ?? null, best_submitted_at: top?.submitted_at ?? null, attempts: taken.length, skills: traits(a.who), meets_requirements: short && !short.length, requirement_gaps: short ?? [],
        applicant: { _id: c._id, full_name: c.full_name, email: c.email, phone: c.phone, cv: c.cv, target_department: world.departments.find((d) => d._id === c.target) ?? null },
      };
    });
    [...all].filter((a) => a.best_score != null).sort((a, b) => b.best_score! - a.best_score!).forEach((a, i) => { a.rank = i + 1; });
    const scores = all.flatMap((a) => (a.best_score == null ? [] : [a.best_score]));
    const status = params.get("status"), sort = params.get("sort") ?? "score", turn = params.get("order") === "asc" ? 1 : -1;
    const list = all.filter((a) => (!status || a.status === status) && found(params, a.applicant.full_name, a.applicant.email, a.applicant.phone)).sort((a, b) => turn * (
      sort === "name" ? a.applicant.full_name.localeCompare(b.applicant.full_name) : sort === "applied" ? a.createdAt.localeCompare(b.createdAt) : sort === "status" ? STAGES.indexOf(a.status) - STAGES.indexOf(b.status) : (a.best_score ?? -1) - (b.best_score ?? -1)));
    const { data, meta } = paged(list, params);
    return {
      data, summary: { total: all.length, by_status: Object.fromEntries(STAGES.map((s) => [s, all.filter((a) => a.status === s).length])), average_score: scores.length ? Math.round(scores.reduce((n, x) => n + x, 0) / scores.length) : null, scored: scores.length },
      meta: { ...meta, sort, order: turn === 1 ? "asc" : "desc", status, search: params.get("search"), job: { _id: jobId, job_title: j.job_title, department: world.departments.find((d) => d._id === departmentOf(j)) ?? null } },
    };
  };

  // ---- Candidates ----
  const row = (c: SampleCandidate, department?: string): CandidateRow => {
    const { taken, top } = best(c._id, department);
    const mine = applications.filter((a) => a.who === c._id).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    const { target, registered, ...facts } = c;
    return {
      ...facts, phone: c.phone || null, createdAt: world.date(registered), target_department: world.departments.find((d) => d._id === target) ?? null, score_department: top ? { _id: top.department_id, department_name: top.department_name! } : null,
      best_score: top?.percentage ?? null, best_result: top?.result ?? null, best_attempt_id: top?._id ?? null, attempts: taken.length, last_submitted_at: taken.map((a) => a.submitted_at!).sort().at(-1) ?? null,
      departments: taken.map((a) => ({ department_id: a.department_id, department_name: a.department_name!, best_score: a.percentage!, result: a.result!, attempts: 1 })), skills: traits(c._id), pipeline_status: mine[0]?.status ?? null, applications: mine.length,
    };
  };
  const candidates = (params: URLSearchParams) => {
    const is = (key: string) => params.get(key) || undefined;
    const atLeast = (key: string, value?: number | null) => !is(key) || (value ?? -1) >= Number(is(key));
    const sort = is("sort") ?? "last_submitted", turn = params.get("order") === "asc" ? 1 : -1;
    const by = (u: CandidateRow): string | number => sort.startsWith("skill:") ? u.skills.find((s) => s.skill_id === sort.slice(6))?.percentage ?? -1 : sort === "name" ? u.full_name : sort === "best_score" ? u.best_score ?? -1 : sort === "experience" ? u.years_experience ?? -1 : sort === "registered" ? u.createdAt ?? "" : u.last_submitted_at ?? "";
    return world.candidates.map((c) => row(c, is("department"))).filter((u) =>
      found(params, u.full_name, u.email, u.phone, u.location, u.target_department?.department_name)
      && (!is("department") || !!u.attempts || u.target_department?._id === is("department"))
      && (!is("result") || (is("result") === "not_taken" ? !u.attempts : u.best_result === is("result")))
      && (!is("status") || (is("status") === "none" ? !u.applications : u.pipeline_status === is("status")))
      && (!is("has_cv") || String(!!u.cv) === is("has_cv"))
      && atLeast("min_score", u.best_score) && (!is("max_score") || (u.best_score != null && u.best_score <= Number(is("max_score"))))
      && (!(is("submitted_from") || is("submitted_to")) || isBetween(u.last_submitted_at?.slice(0, 10), is("submitted_from") ?? "", is("submitted_to") ?? "")) && atLeast("min_experience", u.years_experience)
      && (!is("skill") || atLeast("min_skill", u.skills.find((s) => s.skill_id === is("skill"))?.percentage))
      && (!is("location") || !!u.location?.toLowerCase().includes(is("location")!.toLowerCase())),
    ).sort((a, b) => { const x = by(a), y = by(b); return turn * (typeof x === "number" ? x - (y as number) : x.localeCompare(String(y))); });
  };
  const csv = (params: URLSearchParams) => {
    // A cell that begins like a formula would run in a spreadsheet, so it is made plain text.
    const cell = (v: unknown) => `"${String(v ?? "").replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
    return [["Name", "Email", "Phone", "Location", "Target department", "Best score", "Result", "Tests", "Stage"], ...candidates(params).map((u) => [u.full_name, u.email, u.phone, u.location, u.target_department?.department_name, u.best_score, u.best_result, u.attempts, u.pipeline_status])].map((r) => r.map(cell).join(",")).join("\n");
  };

  // ---- Invitations ----
  interface Invite extends Omit<AdminInvitation, "candidate" | "job" | "can_revoke" | "can_resend"> { who: string; jobId: string }
  const invite = (who: string, jobId: string, more: Partial<Invite>): Invite => ({
    _id: id("nv"), who, jobId, type: "apply", status: "pending", message: null, createdAt: now(), expires_at: new Date(Date.now() + OPEN_DAYS * DAY).toISOString(), responded_at: null, decline_reason: null,
    email_sent_at: now(), email_error: null, resend_count: 0, application_id: null, invited_by: me(), ...more,
  });
  const invitations: Invite[] = [
    invite("u3", "job-1", { status: "expired", createdAt: ago(20), email_sent_at: ago(20), expires_at: ago(6) }),
    invite("u3", "job-3", { status: "declined", createdAt: ago(9), email_sent_at: ago(9), expires_at: ago(-5), responded_at: ago(8), decline_reason: "I am looking for work in care." }),
  ].filter((i) => job(i.jobId) && world.candidates.some((c) => c._id === i.who));
  const sent = ({ who, jobId, ...i }: Invite): AdminInvitation => {
    const c = person(who), j = job(jobId), waiting = i.status === "pending";
    return { ...i, candidate: { _id: who, full_name: c.full_name, email: c.email }, job: j ? { _id: jobId, job_title: j.job_title, is_active: j.is_active !== false } : null, can_revoke: waiting, can_resend: waiting && Date.now() - Date.parse(i.email_sent_at ?? "") > 600_000 };
  };
  const waiting = (who: string, jobId: string) => invitations.some((i) => i.who === who && i.jobId === jobId && i.status === "pending");
  /** Why someone cannot be invited to a job, if they cannot. */
  const barred = (who: string, j: IJob): [reason: string, message: string] | null =>
    j.is_active === false ? ["job_closed", "This job is closed."]
      : best(who, departmentOf(j)).top?.result !== "pass" ? ["not_certified", `Has not passed the ${nameOf(departmentOf(j))} test.`]
      : applications.some((a) => a.who === who && a.jobId === j._id) ? ["already_applied", "Has already applied."]
      : waiting(who, j._id!) ? ["pending_invite", "Has an invitation waiting."]
      : gaps(who, j)?.length ? ["below_requirements", `${gaps(who, j)!.join(". ")}.`] : null;
  const recommended = (jobId: string, params: URLSearchParams) => {
    const j = job(jobId) ?? refuse(404, "This job is not on record."), department = departmentOf(j), ready = isReady(department);
    const passed = world.candidates.filter((c) => best(c._id, department).top?.result === "pass");
    const open = { ...j, is_active: true };
    const fit = ready ? passed.filter((c) => !barred(c._id, open)) : [];
    const sort = params.get("sort") ?? "score", turn = params.get("order") === "asc" ? 1 : -1;
    const ranked = fit.map((c) => {
      const { taken, top } = best(c._id, department), last = invitations.filter((i) => i.who === c._id && i.jobId === jobId).at(-1);
      const { target, registered: _registered, ...facts } = c; void _registered;
      return {
        candidate: { ...facts, phone: c.phone || null, target_department: world.departments.find((d) => d._id === target) ?? null }, rank: 0, best_score: top!.percentage!, best_attempt_id: top!._id, best_submitted_at: top!.submitted_at, attempts: taken.length, skills: traits(c._id),
        last_invite: last ? { _id: last._id, type: last.type, status: last.status, createdAt: last.createdAt, responded_at: last.responded_at } : null,
      };
    }).sort((a, b) => b.best_score - a.best_score).map((r, i) => ({ ...r, rank: i + 1 }));
    const { data, meta } = paged(ranked.filter((r) => found(params, r.candidate.full_name, r.candidate.email, r.candidate.location)).sort((a, b) => turn * (
      sort === "name" ? a.candidate.full_name.localeCompare(b.candidate.full_name) : sort === "experience" ? (a.candidate.years_experience ?? -1) - (b.candidate.years_experience ?? -1) : sort === "submitted" ? a.best_submitted_at!.localeCompare(b.best_submitted_at!) : a.best_score - b.best_score)), params);
    return {
      data, summary: { eligible: fit.length, passed: passed.length, pending_invites: invitations.filter((i) => i.jobId === jobId && i.status === "pending").length, below_requirements: passed.filter((c) => barred(c._id, open)?.[0] === "below_requirements").length },
      meta: { ...meta, sort, order: turn === 1 ? "asc" : "desc", requirements: { min_score: j.min_score ?? null, required_skills: [] }, warning: ready ? null : `${nameOf(department)} needs more questions before anyone can be recommended.`, job: { _id: jobId, job_title: j.job_title, is_active: j.is_active !== false, department: { _id: department, department_name: nameOf(department) } } },
    };
  };

  const banks = () => world.departments.map((d) => ({ department_id: d._id, department_name: d.department_name, question_count: world.questions(d._id).length, settings: { ...rules(d._id) }, assessment_ready: isReady(d._id) }));
  const stats = (department: string) => {
    const taken = world.candidates.flatMap((c) => attempts(c._id).filter((a) => a.department_id === department));
    // Ten sample sittings stand behind each figure, so that the marks for hard and easy can be seen.
    const questions = world.questions(department).map((q, i) => {
      const percent = taken.length ? [96, 72, 64, 81, 55, 8][i % 6] : null;
      const skill = world.skills.find((s) => s._id === q.skill_category);
      return { question_id: q._id, question_text: q.question_text, skill_id: skill?._id ?? null, skill_name: skill?.skill_name ?? null, time_seconds: q.time_seconds, scenario_repeats_question: false, served: percent == null ? 0 : 25, answered: percent == null ? 0 : 25, correct: Math.round((percent ?? 0) / 4), percent_correct: percent, average_time_seconds: percent == null ? null : 12 + i, flag: percent == null ? null : percent < 20 ? "too_hard" as const : percent > 95 ? "too_easy" as const : null };
    }).sort((a, b) => (a.percent_correct ?? 101) - (b.percent_correct ?? 101));
    return { department_id: department, department_name: nameOf(department), total: questions.length, flagged: questions.filter((q) => q.flag).length, questions };
  };

  /** The answer to a request, or undefined when it is not for this part of the server. */
  const answer = (method: string, path: string, params: URLSearchParams, body: Body): unknown => {
    const p = path.split("/");
    if (method === "get") {
      if (path === "users/candidates/recent-activity") { const { data, meta } = paged(candidates(params), params); return { data, meta: { ...meta, sort: params.get("sort"), order: params.get("order"), search: params.get("search") } }; }
      if (path === "departments/by-questions") return banks();
      if (path === "departments") return world.departments.map((d) => ({ ...d, ...rules(d._id), assessment_ready: isReady(d._id) }));
      if (path.startsWith("questions/stats/department/")) return stats(p[3]);
      if (path.startsWith("assessment/review/candidate/")) return attempts(p[3]).map(({ test: _test, department_id: _department, ...a }) => { void _test; void _department; return a; });
      if (p[0] === "assessment" && p[2] === "answers") return answers(p[1]);
      if (path.startsWith("jobs/applications/candidate/")) return applications.filter((a) => a.who === p[3]).map(shown);
      if (p[0] === "jobs" && p[2] === "applicants") return applicants(p[1], params);
      if (p[0] === "jobs" && p[2] === "recommended") return recommended(p[1], params);
      if (path === "invitations") {
        const all = invitations.filter((i) => (!params.get("job") || i.jobId === params.get("job")) && (!params.get("candidate") || i.who === params.get("candidate"))).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        const by_status = Object.fromEntries((["pending", "accepted", "declined", "expired", "revoked"] as InvitationStatus[]).map((s) => [s, all.filter((i) => i.status === s).length]));
        return { ...paged(all.filter((i) => !params.get("status") || i.status === params.get("status")).map(sent), params), summary: { total: all.length, by_status } };
      }
      return undefined;
    }
    if (p[0] === "jobs" && p[1] === "applications" && p[3]) {
      mayHire();
      const a = applications.find((x) => x._id === p[2]) ?? refuse(404, "This application is not on record.");
      if (p[3] === "status") {
        put(a, body.status as PipelineStatus, (body.note as string) || null);
        world.log(`moved to ${a.status}`, person(a.who).full_name);
        return { ...shown(a), ...(body.notify ? { email: { sent: true, error: null } } : {}) };
      }
      a.notes = [...a.notes, { _id: id("note"), text: String(body.text), at: now(), by_admin: me() }];
      return shown(a);
    }
    if (path === "invitations/eligibility") return {
      candidates: (body.candidate_ids as string[]).map((who) => ({ _id: who, full_name: person(who).full_name })),
      jobs: world.jobs().filter((j) => j.is_active !== false).map((j) => {
        const each = (body.candidate_ids as string[]).map((who) => ({ who, why: barred(who, j) }));
        return {
          job_id: j._id!, job_title: j.job_title, department_name: nameOf(departmentOf(j)), eligible: each.filter((x) => !x.why).map((x) => ({ candidate_id: x.who, best_score: best(x.who, departmentOf(j)).top!.percentage! })),
          skipped: each.flatMap((x) => (x.why ? [{ candidate_id: x.who, reason: x.why[0], reason_message: x.why[1] }] : [])),
        };
      }),
    };
    if (p[0] === "jobs" && p[2] === "invitations") {
      mayHire();
      const j = job(p[1]) ?? refuse(404, "This job is not on record.");
      const results: InviteResult[] = (body.candidate_ids as string[]).map((who) => {
        const c = person(who), why = barred(who, j), about = { candidate_id: who, full_name: c.full_name, email: c.email };
        if (why) return { ...about, outcome: "skipped", reason: why[0], reason_message: why[1] };
        const i = invite(who, j._id!, { type: body.type as Invite["type"], message: (body.message as string) || null });
        invitations.push(i);
        world.log("invited to a job", c.full_name);
        return { ...about, outcome: "invited", invitation_id: i._id };
      });
      const n = (o: InviteResult["outcome"]) => results.filter((r) => r.outcome === o).length;
      return { job_id: j._id, type: body.type, dry_run: false, counts: { invited: n("invited"), email_failed: 0, skipped: n("skipped"), eligible: 0 }, results };
    }
    if (p[0] === "invitations" && p[2]) {
      mayHire();
      const i = invitations.find((x) => x._id === p[1]) ?? refuse(404, "This invitation is not on record.");
      if (i.status !== "pending") refuse(400, "This invitation has been answered.");
      if (p[2] === "revoke") Object.assign(i, { status: "revoked", responded_at: now() }); else Object.assign(i, { resend_count: i.resend_count + 1, email_sent_at: now() });
      return sent(i);
    }
    if (p[0] === "departments" && p[2] === "settings") { mayOwn(); return Object.assign(rules(p[1]), body); }
    return undefined;
  };
  const counts = (jobId: string) => {
    const all = applications.filter((a) => a.jobId === jobId);
    return { application_count: all.length, applicant_stats: { shortlisted: all.filter((a) => a.status === "shortlisted").length, hired: all.filter((a) => a.status === "hired").length } };
  };
  return { answer, setStage, counts, csv };
};
