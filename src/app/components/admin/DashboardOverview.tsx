import { Link, useSearchParams } from "react-router-dom";
import { StatCard } from "../AdminDashboard";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { ArrowRight, FlatIcon, departmentIcon } from "../brand/icons";
import { DataTable } from "../brand/DataTable";
import { DateRangeFilter } from "../brand/DateRangeFilter";
import { EmptyState } from "../brand/EmptyState";
import { PageHead } from "../brand/PageHead";
import { useAuth } from "../../context/AuthContext";
import { useTrends } from "../../hooks/useAnalytics";
import { useRecentAssessments } from "../../hooks/useCandidates";
import { useHardCopyOrders } from "../../hooks/useCertificates";
import { useDashboardMetrics } from "../../hooks/useDashboard";
import { useJobStats } from "../../hooks/useJobs";
import { useTransactions } from "../../hooks/usePayments";
import { inRange, useDateRange } from "../../lib/dateRange";
import { formatDateTime } from "../../lib/format";
import { DatesIgnored, Panel, TimePanel, changeText, periodOf } from "./charts";

const DashboardOverviewModule: React.FC = () => {
  const { user } = useAuth();
  const isAdmin = !!user && user.role === "admin";
  const [range, setRange] = useDateRange("30d");
  const [params] = useSearchParams();

  const { data: metric } = useDashboardMetrics(isAdmin, range);
  const { data: trends, isLoading: trendsLoading } = useTrends(isAdmin, range);
  const { data: recent, isLoading: recentLoading } = useRecentAssessments(isAdmin, range);
  const { data: orders } = useHardCopyOrders(isAdmin);
  const { data: waiting } = useTransactions({ status: "pending" });
  const { data: jobStats } = useJobStats(isAdmin);

  const { dated, ignored, label } = periodOf(range, metric);
  const toPost = (orders ?? []).filter((o) => o.status !== "shipped").length;
  const toPay = waiting?.length ?? 0;

  // What a person has to act on, whatever the dates are.
  const attention = [
    { icon: "certificate", count: toPost, text: toPost === 1 ? "hard copy to post" : "hard copies to post", to: "/admin/certificates?tab=hardcopy" },
    { icon: "subscription", count: toPay, text: toPay === 1 ? "payment waiting" : "payments waiting", to: "/admin/payments?status=pending" },
    { icon: "team", count: jobStats?.total_applicants ?? 0, text: "applicants on record", to: "/admin/jobs" },
  ];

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
        <StatCard title={dated ? "New candidates" : "Total candidates"} value={(metric?.totalCandidates ?? 0).toLocaleString()} description="Registered" trend={changeText(metric?.totalCandidatesMoM, dated)} plate />
        <StatCard title="Tests taken" value={(metric?.assessmentsTaken ?? 0).toLocaleString()} description={label} />
        <StatCard title="Average pass rate" value={`${metric?.avgPassRate ?? 0}%`} description="Across all departments" trend={changeText(metric?.passRateMoM, dated, ["higher", "lower"])} />
        <StatCard title="Open jobs" value={metric?.activeJobsCount ?? 0} description="Taking applications today" />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <TimePanel
          className="xl:col-span-2"
          title="Tests taken."
          sub={label}
          measure="Tests"
          loading={trendsLoading}
          data={(trends ?? []).map((t) => ({ label: t.month, value: t.assessments }))}
        />
        <Panel title="Needs attention." sub="As things stand today">
          <ul className="wv-list">
            {attention.map((a) => (
              <li key={a.icon}>
                <FlatIcon name={a.icon} className="w-10 h-10" />
                <span><span className="font-semibold text-foreground tabular-nums">{a.count.toLocaleString()}</span> {a.text}</span>
                <span className="wv-list__end">
                  <Link to={a.to} className="font-semibold text-primary hover:underline underline-offset-4" aria-label={`Open: ${a.text}`}>Open</Link>
                </span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <section className="space-y-4" aria-labelledby="recent-tests">
        <h2 id="recent-tests" className="font-display font-extrabold text-h3 tracking-display">Recent tests.</h2>
        {recentLoading ? (
          <div className="h-64 rounded-card bg-muted animate-pulse" aria-label="Loading" />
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
              { key: "score", head: "Score", num: true, cell: (r) => `${r.percentage}%` },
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
