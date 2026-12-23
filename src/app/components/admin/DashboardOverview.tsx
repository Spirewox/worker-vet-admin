import { Link, useSearchParams } from "react-router-dom";
import { StatCard } from "../AdminDashboard";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { ArrowRight, FlatIcon, departmentIcon } from "../brand/icons";
import { DataTable } from "../brand/DataTable";
import { DateRangeFilter } from "../brand/DateRangeFilter";
import { EmptyState } from "../brand/EmptyState";
import { LoadingTable } from "../brand/Loader";
import { PageHead } from "../brand/PageHead";
import { useAuth } from "../../context/AuthContext";
import { useTrends } from "../../hooks/useAnalytics";
import { useDepartmentsPassRate, useRecentAssessments } from "../../hooks/useCandidates";
import { useDashboardMetrics } from "../../hooks/useDashboard";
import { useJobStats } from "../../hooks/useJobs";
import { inRange, useDateRange } from "../../lib/dateRange";
import { isOn } from "../../lib/features";
import { formatDateTime } from "../../lib/format";
import { BarsPanel, DatesIgnored, TimePanel, periodOf, pointsText } from "./charts";
import { ComingUp, NeedsAttention } from "./DashboardHiring";
import { formatPercent } from "../../lib/percent";

const DashboardOverviewModule: React.FC = () => {
  const { user } = useAuth();
  const isAdmin = !!user && user.role === "admin";
  const [range, setRange] = useDateRange("30d");
  const [params] = useSearchParams();

  const { data: metric } = useDashboardMetrics(isAdmin, range);
  const { data: trends, isLoading: trendsLoading } = useTrends(isAdmin, range);
  const { data: recent, isLoading: recentLoading } = useRecentAssessments(isAdmin, range);
  const { data: jobStats } = useJobStats(isAdmin);
  // Until the trends endpoint exists, the dashboard shows the pass rate by department, as it did before.
  const trended = isOn("analytics");
  const { data: passRates, isLoading: ratesLoading } = useDepartmentsPassRate(isAdmin && !trended, range);
  const attention = isOn("interviews") || isOn("employees") || isOn("payments");

  const { dated, ignored, label } = periodOf(range, metric);
  const joined = !metric ? undefined : !dated ? `${metric.candidatesThisMonth.toLocaleString()} joined this month` : metric.before && `${metric.before.totalCandidates.toLocaleString()} in the period before`;
  const shown = (recent ?? []).filter((r) => inRange(range, r.submitted_at)).slice(0, 8);

  return (
    <div className="space-y-8">
      <PageHead
        icon="tracking"
        label="Overview"
        title="Dashboard."
        action={
          <Button variant="outline" asChild>
            <Link to={`/admin/analytics${params.size ? `?${params}` : ""}`}>Open analytics <ArrowRight className="w-4 h-4" /></Link>
          </Button>
        }
      >
        What came in, and what needs you.
      </PageHead>

      <DateRangeFilter range={range} onChange={setRange} />
      {ignored && <DatesIgnored />}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 md:gap-6">
        <StatCard title={dated ? "New candidates" : "Total candidates"} value={(metric?.totalCandidates ?? 0).toLocaleString()} description="Registered" trend={joined} plate />
        <StatCard title="Tests taken" value={(metric?.assessmentsCompleted ?? 0).toLocaleString()} description={label} />
        <StatCard title="Pass rate" value={formatPercent(metric?.passRate ?? 0)} description="Across all departments" trend={pointsText(dated ? metric?.before && metric.passRate - metric.before.passRate : metric?.passRateChange, dated)} />
        <StatCard title="Open jobs" value={metric?.activeJobsCount ?? 0} description={jobStats ? `${jobStats.total_applicants.toLocaleString()} applicants on record` : "Taking applications today"} />
      </div>

      {(attention || isOn("interviews")) && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          {attention && <NeedsAttention />}
          {isOn("interviews") && <ComingUp />}
        </div>
      )}

      {trended ? (
        <TimePanel title="Tests taken." sub={label} measure="Tests" loading={trendsLoading}
          data={(trends ?? []).map((t) => ({ label: t.month, value: t.assessments }))} />
      ) : (
        <BarsPanel title="Pass rate by department." sub={label} head="Department" measure="Pass rate" max={100} format={(v) => formatPercent(v)} loading={ratesLoading}
          rows={(passRates ?? []).map((p) => ({ label: p.department_name, value: p.percentage ?? 0, note: `${p.total_passed.toLocaleString()} of ${p.total_people.toLocaleString()}` }))} />
      )}

      <section className="space-y-4" aria-labelledby="recent-tests">
        <h2 id="recent-tests" className="font-display font-extrabold text-h3 tracking-display">Recent tests.</h2>
        {recentLoading ? (
          <LoadingTable label="Loading recent tests" />
        ) : !shown.length ? (
          <EmptyState figure="test" title="No tests in these dates."
            action={<Button variant="outline" onClick={() => setRange({ key: "all" })}>Show all time</Button>}>
            Results appear here as candidates submit them.
          </EmptyState>
        ) : (
          <DataTable
            label="Recent tests"
            rows={shown}
            rowKey={(r) => `${r.participant_name}-${r.job_department}-${r.submitted_at}`}
            columns={[
              { key: "who", head: "Candidate", cell: (r) => <span className="font-semibold text-foreground">{r.participant_name}</span> },
              { key: "department", head: "Department", cell: (r) => (
                <span className="flex items-center gap-3"><FlatIcon name={departmentIcon(r.job_department)} className="w-10 h-10" /> {r.job_department}</span>
              ) },
              { key: "score", head: "Score", num: true, cell: (r) => formatPercent(r.percentage) },
              { key: "result", head: "Result", cell: (r) => <Badge variant={r.result === "pass" ? "success" : "destructive"}>{r.result === "pass" ? "Passed" : "Not passed"}</Badge> },
              { key: "when", head: "Submitted", cell: (r) => <span className="text-muted-foreground whitespace-nowrap">{formatDateTime(r.submitted_at)}</span> },
            ]}
            foot={<>
              <span>The latest {shown.length}</span>
              <Link to="/admin/users" className="font-semibold text-primary hover:underline underline-offset-4">View all candidates</Link>
            </>}
          />
        )}
      </section>
    </div>
  );
};

export default DashboardOverviewModule;
