// Sample figures that answer for any dates. One made-up record a day, the same
// on every load, so the tiles, charts and tables of a period agree with each
// other. Dev only: used by mockApi.ts.
import { toDay } from "./dateRange";

const DAYS = 540;
const DAY = 86_400_000;

const DEPARTMENTS = [
  { name: "Patient care", share: 0.48, pass: 0.78 },
  { name: "Operations", share: 0.31, pass: 0.61 },
  { name: "Administration", share: 0.21, pass: 0.54 },
];
const TRAITS = [
  { skill_id: "sk-trust", skill_name: "Trust", base: 81 },
  { skill_id: "sk-integrity", skill_name: "Integrity", base: 77 },
  { skill_id: "sk-prof", skill_name: "Professionalism", base: 69 },
  { skill_id: "sk-ethics", skill_name: "Ethics", base: 58 },
  { skill_id: "sk-comm", skill_name: "Communication", base: 52 },
];
const PEOPLE = ["Ada Obi", "Bola Eze", "Chidi Umeh", "Ngozi Ali", "Femi Cole"];
const PRICE = { training: 500, certificate: 50 };

// A repeatable number from 0 to 1 for a day and a purpose.
const chance = (day: number, salt: number) => {
  const x = Math.sin(day * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
};

interface Day {
  day: string;
  signups: number;
  tests: number[];
  passed: number[];
  training: number;
  certificate: number;
  hired: number;
}

const build = (): Day[] => {
  const now = new Date();
  return Array.from({ length: DAYS }, (_, i) => {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (DAYS - 1 - i));
    const n = Math.floor(date.getTime() / DAY);
    const weekend = date.getDay() === 0 || date.getDay() === 6;
    const growth = 0.55 + (0.45 * i) / DAYS;
    const total = Math.round((weekend ? 5 : 14) * growth * (0.7 + 0.6 * chance(n, 1)));
    const tests = DEPARTMENTS.map((d, k) => Math.round(total * d.share + chance(n, 10 + k) * 0.8));
    const passed = tests.map((t, k) => Math.min(t, Math.round(t * DEPARTMENTS[k].pass * (0.85 + 0.3 * chance(n, 20 + k)))));
    const passes = passed.reduce((a, b) => a + b, 0);
    const taken = tests.reduce((a, b) => a + b, 0);
    const certificate = Math.round(passes * 0.7);
    return {
      day: toDay(date),
      signups: Math.round(taken * (1.2 + 0.3 * chance(n, 2))),
      tests,
      passed,
      training: Math.round((taken - passes) * 0.6),
      certificate,
      hired: chance(n, 4) > 0.55 ? 1 : 0,
    };
  });
};
const series = build();

const sum = (days: Day[], pick: (d: Day) => number) => days.reduce((a, d) => a + pick(d), 0);
const all = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const tests = (d: Day) => all(d.tests);
const passes = (d: Day) => all(d.passed);
const revenue = (d: Day) => d.training * PRICE.training + d.certificate * PRICE.certificate;
const share = (part: number, whole: number) => (whole ? Math.round((part / whole) * 100) : 0);
const change = (now: number, before: number) => (before ? Math.round(((now - before) / before) * 100) : undefined);

const between = (from: string, to: string) => series.filter((d) => d.day >= from && d.day <= to);

// The period asked for, and the one of the same length before it. For all time
// the comparison is the last 30 days against the 30 before.
const periods = (params: URLSearchParams) => {
  const from = params.get("from");
  const to = params.get("to");
  if (!from || !to) return { days: series, latest: series.slice(-30), before: series.slice(-60, -30), period: undefined };
  const days = between(from, to);
  const length = Math.round((Date.parse(to) - Date.parse(from)) / DAY) + 1;
  const start = new Date(`${from}T00:00:00`);
  const back = (n: number) => toDay(new Date(start.getFullYear(), start.getMonth(), start.getDate() - n));
  const before = back(length) >= series[0].day ? between(back(length), back(1)) : [];
  return { days, latest: days, before, period: { from, to } };
};

const metrics = (params: URLSearchParams) => {
  const { days, latest, before, period } = periods(params);
  const rate = (d: Day[]) => share(sum(d, passes), sum(d, tests));
  const month = (list: Day[]) => ({ candidates: sum(list, (d) => d.signups), tests: sum(list, tests), rate: list.length ? rate(list) : null });
  const last = month(latest), earlier = month(before);
  return {
    totalCandidates: sum(days, (d) => d.signups), candidatesThisMonth: last.candidates, candidatesLastMonth: earlier.candidates,
    assessmentsCompleted: sum(days, tests), assessmentsThisMonth: last.tests, assessmentsLastMonth: earlier.tests,
    passRate: rate(days), candidatesAssessed: sum(days, tests), candidatesPassed: sum(days, passes),
    passRateThisMonth: last.rate, passRateLastMonth: earlier.rate, passRateChange: last.rate == null || earlier.rate == null ? null : last.rate - earlier.rate,
    before: period && before.length ? { totalCandidates: earlier.candidates, passRate: earlier.rate ?? 0 } : undefined,
    activeJobsCount: 2,
    period,
  };
};

const summary = (params: URLSearchParams) => {
  const { days, latest, before } = periods(params);
  return {
    total: sum(days, revenue),
    training: sum(days, (d) => d.training * PRICE.training),
    certificate: sum(days, (d) => d.certificate * PRICE.certificate),
    transactions: sum(days, (d) => d.training + d.certificate),
    totalMoM: change(sum(latest, revenue), sum(before, revenue)),
  };
};

// Days for a month, weeks for a quarter, months beyond that.
const trends = (params: URLSearchParams) => {
  const { days } = periods(params);
  const show = (day: string, options: Intl.DateTimeFormatOptions) => new Date(`${day}T00:00:00`).toLocaleDateString("en-GB", options);
  const groups = new Map<string, { label: string; days: Day[] }>();
  days.forEach((d, i) => {
    const [key, label] =
      days.length <= 31 ? [d.day, show(d.day, { day: "numeric", month: "short" })]
      : days.length <= 120 ? [String(Math.floor(i / 7)), show(days[Math.floor(i / 7) * 7].day, { day: "numeric", month: "short" })]
      : [d.day.slice(0, 7), show(d.day, { month: "short", year: "2-digit" })];
    const group = groups.get(key) ?? { label, days: [] };
    group.days.push(d);
    groups.set(key, group);
  });
  return [...groups.values()].map((g) => ({
    month: g.label,
    assessments: sum(g.days, tests),
    passed: sum(g.days, passes),
    pass_rate: share(sum(g.days, passes), sum(g.days, tests)),
    revenue: sum(g.days, revenue),
  }));
};

const passRates = (params: URLSearchParams) => {
  const { days } = periods(params);
  return DEPARTMENTS.map((d, k) => {
    const total_people = sum(days, (x) => x.tests[k]);
    const total_passed = sum(days, (x) => x.passed[k]);
    return { department_name: d.name, percentage: share(total_passed, total_people), total_people, total_passed };
  });
};

const traits = (params: URLSearchParams) => {
  const { days } = periods(params);
  if (!days.length) return [];
  return TRAITS.map(({ base, ...t }, k) => ({
    ...t,
    average_percentage: Math.min(100, Math.round(base + (chance(days.length * 7 + k, 5) - 0.5) * 8)),
  }));
};

const funnel = (params: URLSearchParams) => {
  const { days } = periods(params);
  const registered = sum(days, (d) => d.signups);
  if (!registered) return [];
  return [
    { stage: "Registered", count: registered },
    { stage: "Took the test", count: sum(days, tests) },
    { stage: "Passed", count: sum(days, passes) },
    { stage: "Certified", count: sum(days, (d) => d.certificate) },
    { stage: "Hired", count: sum(days, (d) => d.hired) },
  ];
};

const recent = (params: URLSearchParams) => {
  const { days } = periods(params);
  return days.slice(-60).reverse().flatMap((d) => {
    const n = Math.floor(Date.parse(d.day) / DAY);
    return tests(d) ? [0, 1].map((k) => {
      const department = DEPARTMENTS[Math.floor(chance(n, 30 + k) * 3)];
      const pass = chance(n, 40 + k) < department.pass;
      const at = new Date(`${d.day}T00:00:00`);
      at.setMinutes((16 - k * 5) * 60 + Math.floor(chance(n, 60 + k) * 59));
      return {
        participant_name: PEOPLE[Math.floor(chance(n, 50 + k) * PEOPLE.length)],
        job_department: department.name,
        percentage: Math.round(pass ? 70 + chance(n, 70 + k) * 28 : 35 + chance(n, 70 + k) * 34),
        result: pass ? "pass" : "fail",
        submitted_at: at.toISOString(),
      };
    }).filter((t) => Date.parse(t.submitted_at) <= Date.now()) : [];
  }).slice(0, 20);
};

const ROUTES: Record<string, (params: URLSearchParams) => unknown> = {
  "assessment/metrics": metrics,
  "assessment/recent": recent,
  "assessment/department/pass-rate": passRates,
  "assessment/global/skills": traits,
  "analytics/trends": trends,
  "analytics/funnel": funnel,
  "payments/summary": summary,
};

export const resolveSeries = (path: string, params: URLSearchParams) => ROUTES[path]?.(params);
