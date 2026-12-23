import { StatCard } from "../AdminDashboard";
import { Button } from "../ui/button";
import { Download } from "../brand/icons";
import { DateRangeFilter } from "../brand/DateRangeFilter";
import { PageHead } from "../brand/PageHead";
import { useAuth } from "../../context/AuthContext";
import { useTrends } from "../../hooks/useAnalytics";
import { useDepartmentsPassRate } from "../../hooks/useCandidates";
import { useDashboardMetrics, useGlobalSkillPerformance } from "../../hooks/useDashboard";
import { useRevenueSummary } from "../../hooks/usePayments";
import { useDateRange } from "../../lib/dateRange";
import { downloadCsv } from "../../lib/export";
import { isOn } from "../../lib/features";
import { formatNaira } from "../../lib/format";
import { BarsPanel, DatesIgnored, TimePanel, changeText, periodOf } from "./charts";
import { HiringAnalytics } from "./HiringAnalytics";
import { formatPercent } from "../../lib/percent";

const shortNaira = (v: number) =>
  v >= 1_000_000 ? `₦${+(v / 1_000_000).toFixed(1)}m` : v >= 1_000 ? `₦${+(v / 1_000).toFixed(1)}k` : `₦${v}`;
const percent = (v: number) => formatPercent(v);

const AnalyticsModule: React.FC = () => {
  const { user } = useAuth();
  const isAdmin = !!user && user.role === "admin";
  const [range, setRange] = useDateRange("30d");

  const { data: metric } = useDashboardMetrics(isAdmin, range);
  const { data: revenue } = useRevenueSummary(range);
  const { data: trends, isLoading: trendsLoading } = useTrends(isAdmin, range);
  const { data: passRates, isLoading: ratesLoading } = useDepartmentsPassRate(isAdmin, range);
  const { data: skills, isLoading: skillsLoading } = useGlobalSkillPerformance(range);

  const { dated, ignored, label } = periodOf(range, metric);
  const points = trends ?? [];

  const exportTrends = () =>
    downloadCsv(
      `analytics-${dated ? `${range.from}-to-${range.to}` : "all-time"}`,
      // Revenue is only counted once payments exist.
      points.map((t) => ({ period: t.month, tests: t.assessments, passed: t.passed, pass_rate: t.pass_rate, ...(isOn("payments") ? { revenue: t.revenue } : {}) }))
    );

  return (
    <div className="space-y-8">
      <PageHead
        icon="results"
        label="Overview"
        title="Analytics."
        action={isOn("analytics") && <Button variant="outline" onClick={exportTrends} disabled={!points.length}><Download className="w-4 h-4" /> {isOn("payments") ? "Export tests and revenue" : "Export tests"}</Button>}
      >
        {isOn("interviews") || isOn("employees") ? "How candidates test, who gets hired, and how they behave at work." : "How candidates test, by department and by trait."}
      </PageHead>

      <DateRangeFilter range={range} onChange={setRange} />
      {ignored && <DatesIgnored />}

      <section className="space-y-6" aria-labelledby="a-tests">
        <h2 id="a-tests" className="font-display font-extrabold text-h3 tracking-display">Tests.</h2>
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          {isOn("analytics") && <>
          <TimePanel title="Tests taken." sub={label} measure="Tests" loading={trendsLoading}
            data={points.map((t) => ({ label: t.month, value: t.assessments }))} />
          <TimePanel title="Pass rate." sub={`${label}, share of tests passed`} measure="Pass rate" kind="line" percent format={percent} loading={trendsLoading}
            data={points.map((t) => ({ label: t.month, value: t.pass_rate }))} />
          </>}
          <BarsPanel title="Pass rate by department." sub={label} head="Department" measure="Pass rate" max={100} format={percent} loading={ratesLoading}
            rows={(passRates ?? []).map((p) => ({ label: p.department_name, value: p.percentage ?? 0, note: `${p.total_passed.toLocaleString()} of ${p.total_people.toLocaleString()}` }))} />
          <BarsPanel title="Average score by trait." sub={label} head="Trait" measure="Average score" max={100} format={percent} loading={skillsLoading}
            rows={(skills ?? []).map((s) => ({ label: s.skill_name, value: Math.round(s.average_percentage ?? 0) })).sort((x, y) => y.value - x.value)} />
        </div>
      </section>

      {(isOn("analytics") || isOn("interviews") || isOn("employees")) && <HiringAnalytics isAdmin={isAdmin} range={range} ignored={ignored} label={label} />}

      {isOn("payments") && <section className="space-y-6" aria-labelledby="a-revenue">
        <h2 id="a-revenue" className="font-display font-extrabold text-h3 tracking-display">Revenue.</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 md:gap-6">
          <StatCard title="Total revenue" value={formatNaira(revenue?.total)} description={label} trend={changeText(revenue?.totalMoM, dated, ["more", "less"])} plate />
          <StatCard title="Training" value={formatNaira(revenue?.training)} description="Course purchases" />
          <StatCard title="Certificates" value={formatNaira(revenue?.certificate)} description="Certificates issued" />
        </div>
        <TimePanel title="Revenue over time." sub={label} measure="Revenue" format={formatNaira} short={shortNaira} loading={trendsLoading}
          data={points.map((t) => ({ label: t.month, value: t.revenue }))} />
      </section>}
    </div>
  );
};

export default AnalyticsModule;
