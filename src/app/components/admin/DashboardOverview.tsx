
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../ui/card";
import { StatCard } from "../AdminDashboard";
import { Badge } from "../ui/badge";
import { useDashboardMetrics, useGlobalSkillPerformance } from "../../hooks/useDashboard";
import { useAuth } from "../../context/AuthContext";
import { useDepartmentsPassRate, useRecentAssessments } from "../../hooks/useCandidates";
import { useRevenueSummary } from "../../hooks/usePayments";
import { useTrends, useFunnel } from "../../hooks/useAnalytics";
import { formatNaira } from "../../lib/format";
import {
  ResponsiveContainer, ComposedChart, Area, Line, BarChart, Bar, XAxis, YAxis,
  CartesianGrid, Tooltip,
} from "recharts";


const DashboardOverviewModule: React.FC = () => {
  const { user } = useAuth();
  const isAdmin = !!user && user.role === "admin";

  const { data: metric } = useDashboardMetrics(isAdmin);
  const { data: revenue } = useRevenueSummary();
  const { data: passRates } = useDepartmentsPassRate(isAdmin);
  const { data: assementData, isLoading: assessmentLoading } = useRecentAssessments(isAdmin);
  const { data: performanceSkills } = useGlobalSkillPerformance();
  const { data: trends } = useTrends(isAdmin);
  const { data: funnel } = useFunnel(isAdmin);

  const revenueData = [
    { name: "Training", value: revenue?.training ?? 0 },
    { name: "Certificates", value: revenue?.certificate ?? 0 },
    { name: "Hard copies", value: revenue?.hardcopy ?? 0 },
  ];
  const radarData = (performanceSkills ?? []).map((s) => ({ skill: s.skill_name, score: Number(s.average_percentage?.toFixed(0) ?? 0) }));
  const barData = (passRates ?? []).map((p) => ({ name: p.department_name, pass: p.percentage ?? 0 }));
  const funnelMax = funnel?.[0]?.count || 1;

  return (
    <div className="space-y-8">
      <div>
        <p className="text-label tracking-label uppercase font-semibold text-muted-foreground">This month</p>
        <h2 className="font-display font-extrabold text-h2 tracking-display leading-display text-foreground mt-1">Dashboard.</h2>
        <p className="text-muted-foreground mt-2">How the platform is doing: tests, pass rates and revenue.</p>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 md:gap-6">
        <StatCard title="Total candidates" value={metric?.totalCandidates ?? 0} description="Registered users" trend={metric?.totalCandidatesMoM != null ? `${metric.totalCandidatesMoM}% more than last month` : undefined} plate />
        <StatCard title="Tests taken" value={metric?.assessmentsTaken ?? 0} description="Completed tests" />
        <StatCard title="Average pass rate" value={`${metric?.avgPassRate ?? 0}%`} description="Across all departments" trend={metric?.passRateMoM != null ? `${Math.abs(metric.passRateMoM)}% ${(metric.passRateMoM ?? 0) >= 0 ? "more" : "less"} than last month` : undefined} />
        <StatCard title="Open jobs" value={metric?.activeJobsCount ?? 0} description="Taking applications" />
      </div>

      {/* Revenue KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 md:gap-6">
        <StatCard title="Total revenue" value={formatNaira(revenue?.total)} description="All payments" trend={revenue?.totalMoM != null ? `${revenue.totalMoM}% more than last month` : undefined} plate />
        <StatCard title="Training sales" value={formatNaira(revenue?.training)} description="Course purchases" />
        <StatCard title="Certificate sales" value={formatNaira(revenue?.certificate)} description="Certificates issued" />
        <StatCard title="Hard-copy fees" value={formatNaira(revenue?.hardcopy)} description="Shipped certificates" />
      </div>

      {/* Tests taken + revenue mix */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 xl:gap-8">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Tests taken</CardTitle>
            <CardDescription>By month.</CardDescription>
          </CardHeader>
          <CardContent>
            {!trends?.length ? <ChartEmpty /> : (
              <ResponsiveContainer width="100%" height={280}>
                <ComposedChart data={trends} margin={{ left: -10, right: 8, top: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--wv-surface-sunken)" />
                  <XAxis dataKey="month" tick={{ fontSize: 12, fill: "var(--wv-mist)" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 12, fill: "var(--wv-mist)" }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 8, border: "1px solid var(--wv-border)", fontSize: 12 }} />
                  <Area type="monotone" dataKey="assessments" name="Tests" stroke="var(--wv-action)" fill="var(--wv-carbon)" fillOpacity={0.5} />
                </ComposedChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Revenue mix</CardTitle>
            <CardDescription>Share by paid action.</CardDescription>
          </CardHeader>
          <CardContent>
            {!revenue?.total ? <ChartEmpty /> : (
              <div className="space-y-4">
                {revenueData.map((r) => {
                  const pct = Math.round((r.value / (revenue?.total || 1)) * 100);
                  return (
                    <div key={r.name}>
                      <div className="flex justify-between text-sm mb-1">
                        <span className="font-medium text-foreground-secondary">{r.name}</span>
                        <span className="font-semibold text-foreground tabular-nums">{formatNaira(r.value)}</span>
                      </div>
                      <div className="h-2 w-full bg-muted rounded-full overflow-hidden">
                        <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">{pct}% of revenue</p>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Department bar + Skill radar */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 xl:gap-8">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Pass rate by department</CardTitle>
            <CardDescription>Share of tests passed.</CardDescription>
          </CardHeader>
          <CardContent>
            {!barData.length ? <ChartEmpty /> : (
              <ResponsiveContainer width="100%" height={Math.max(220, barData.length * 48)}>
                <BarChart data={barData} layout="vertical" margin={{ left: 20, right: 16 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--wv-surface-sunken)" horizontal={false} />
                  <XAxis type="number" domain={[0, 100]} unit="%" tick={{ fontSize: 12, fill: "var(--wv-mist)" }} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="name" width={110} tick={{ fontSize: 12, fill: "var(--wv-night-line)" }} axisLine={false} tickLine={false} />
                  <Tooltip cursor={{ fill: "var(--wv-bg)" }} contentStyle={{ borderRadius: 8, border: "1px solid var(--wv-border)", fontSize: 12 }} />
                  <Bar dataKey="pass" name="Pass rate %" radius={[0, 6, 6, 0]} fill="var(--wv-action)" />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Pass rate</CardTitle>
            <CardDescription>By month.</CardDescription>
          </CardHeader>
          <CardContent>
            {!trends?.length ? <ChartEmpty /> : (
              <ResponsiveContainer width="100%" height={200}>
                <ComposedChart data={trends} margin={{ left: -24, right: 8, top: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--wv-surface-sunken)" />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: "var(--wv-mist)" }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11, fill: "var(--wv-mist)" }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 8, border: "1px solid var(--wv-border)", fontSize: 12 }} />
                  <Line type="monotone" dataKey="pass_rate" name="Pass rate %" stroke="var(--wv-action)" strokeWidth={2} dot={false} />
                </ComposedChart>
              </ResponsiveContainer>
            )}
            <div className="mt-5 pt-4 border-t border-border space-y-3">
              <p className="text-label tracking-label uppercase font-semibold text-muted-foreground">Traits across the platform</p>
              {radarData.map((t) => (
                <div key={t.skill}>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="font-medium text-foreground-secondary">{t.skill}</span>
                    <span className="font-semibold text-foreground tabular-nums">{t.score}%</span>
                  </div>
                  <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
                    <div className="h-full rounded-full bg-primary" style={{ width: `${t.score}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Funnel + Recent activity */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 xl:gap-8">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>From sign-up to hire</CardTitle>
            <CardDescription>Each stage, as a share of sign-ups.</CardDescription>
          </CardHeader>
          <CardContent>
            {!funnel?.length ? <ChartEmpty /> : (
              <div className="space-y-3">
                {funnel.map((s, i) => {
                  const pct = Math.round((s.count / funnelMax) * 100);
                  const conv = i === 0 ? 100 : Math.round((s.count / (funnel[i - 1].count || 1)) * 100);
                  return (
                    <div key={s.stage}>
                      <div className="flex justify-between text-sm mb-1">
                        <span className="font-medium text-foreground-secondary">{s.stage}</span>
                        <span className="text-muted-foreground">{s.count.toLocaleString()} {i > 0 && <span className="text-muted-foreground">· {conv}% of prev</span>}</span>
                      </div>
                      <div className="h-7 w-full bg-muted rounded-md overflow-hidden">
                        <div className="h-full rounded-md bg-primary flex items-center justify-end pr-2 text-[10px] font-semibold text-white" style={{ width: `${Math.max(pct, 6)}%` }}>{pct}%</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="bg-background/50">
          <CardHeader>
            <CardTitle className="text-lg">Recent tests</CardTitle>
            <CardDescription>The latest results on record.</CardDescription>
          </CardHeader>
          <CardContent className="px-0">
            <div className="divide-y divide-border">
              {assessmentLoading ? Array.from({ length: 5 }).map((_, i) => <ActivitySkeleton key={i} />) :
                !assementData?.length ? <div className="p-4 text-left text-muted-foreground text-sm">No recent activity.</div> :
                  assementData.map((activity, i) => (
                    <div key={i} className="p-4 flex items-start gap-3">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">{activity?.participant_name}</p>
                        <p className="text-xs text-muted-foreground truncate">{activity.job_department}</p>
                      </div>
                      <Badge variant={activity.result === "pass" ? "success" : "destructive"} className="gap-1 shrink-0">
                        <span className={`w-1.5 h-1.5 rounded-full ${activity.result === "pass" ? "bg-status-passed" : "bg-destructive"}`} />
                        {activity.result === "pass" ? "Passed" : "Not passed"} · {activity?.percentage}%
                      </Badge>
                    </div>
                  ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default DashboardOverviewModule;

const ChartEmpty = () => (
  <div className="h-56 flex items-center justify-center text-muted-foreground border border-dashed rounded-lg text-sm">No data available yet.</div>
);

function ActivitySkeleton() {
  return (
    <div className="p-4 flex items-start gap-3 animate-pulse">
      <div className="mt-1 w-2 h-2 rounded-full bg-(--wv-border) shrink-0" />
      <div className="flex-1 min-w-0 space-y-1">
        <div className="h-3 w-32 bg-muted rounded" />
        <div className="h-3 w-24 bg-muted rounded" />
      </div>
      <div className="h-5 w-10 bg-muted rounded-full" />
    </div>
  );
}
