import {Fragment, useEffect, useState} from "react"
import { Input } from "../ui/input";
import { Briefcase, ChevronDown, Search, Send, Star, TrendingUp, Users, X } from "../brand/icons";
import { FlatIcon, departmentIcon } from "../brand/icons";
import { DataTable } from "../brand/DataTable";
import { EmptyState } from "../brand/EmptyState";
import { PageHead } from "../brand/PageHead";
import { ViewToggle, useViewMode } from "../brand/ViewToggle";
import { Button } from "../ui/button";
import { Badge } from "../ui/badge";
import { useCandidateAssessmentHistory, useCandidates, useCandidateSkills } from "../../hooks/useCandidates";
import type { CandidateAct } from "../../hooks/useCandidates";
import { useAuth } from "../../context/AuthContext";
import { Link } from "react-router-dom";
import { Skeleton } from "../ui/skeleton";
import type { Department } from "../../interface/settings.interface";
import { Pagination, PaginationContent, PaginationItem, PaginationLink, PaginationNext, PaginationPrevious } from "../ui/pagination";
import TalentPool from "./TalentPool";
import { formatDate } from "../../lib/format";

const UserManagementModule: React.FC = () => {
  const {user} = useAuth()
  const [filter, setFilter] = useState<'all' | 'success'>('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1)
  const [debouncedSearch, setDebouncedSearch] = useState(search);
  const limit = 20
  const [selectedUser, setSelectedUser] = useState<CandidateAct >({} as CandidateAct);
  const [expandedHistory, setExpandedHistory] = useState<number | null>(null);
  const [tab, setTab] = useState<'directory' | 'pool'>('directory');
  const [view, setView] = useViewMode("candidates", "table");
  const {data : usersData, isLoading : usersLoading} = useCandidates({
    enabled : !!user && user.role == "admin",
    search : debouncedSearch,
    page,
    limit
  })
  const totalPages = usersData?.meta?.totalPages || 1;

  const getPageNumbers = () => {
    const pages = [];
    for (let i = 1; i <= totalPages; i++) {
      pages.push(i);
    }
    return pages;
  };
  const { data : candidateSkills, isLoading : candidateSkillsLoading, } = useCandidateSkills(selectedUser?._id)

  const { data : assessmentHistory, isLoading : assessmentHistoryLoading, } = useCandidateAssessmentHistory(selectedUser?._id)
  useEffect(() => {
    const handler = setTimeout(() =>{
      setDebouncedSearch(search)
      setPage(1)
    }, 300);
    return () => clearTimeout(handler);
  }, [search]);


  // Helper to calculate Skill stats for a user



  const handleInvite = () => {
    if (!selectedUser) return;
    const subject = encodeURIComponent("Interview Invitation - Workervet");
    const body = encodeURIComponent(`Dear ${selectedUser.full_name},\n\nWe were impressed with your recent assessment results on Workervet. We would like to invite you for an interview to discuss potential opportunities.\n\nPlease let us know your availability for the coming week.\n\nBest regards,\nThe Hiring Team`);
    window.location.href = `mailto:${selectedUser.email}?subject=${subject}&body=${body}`;
  };

  if (tab === 'pool') {
    return (
      <div className="space-y-6">
        <PageHead icon="team" label="Hiring" title="Candidates.">Everyone who has passed a test, ready to shortlist.</PageHead>
        <SubTabs tab={tab} setTab={setTab} />
        <TalentPool />
      </div>
    );
  }

  const shown = (usersData?.data ?? []).filter(
    (u) => filter === 'all' || u?.recent_activity?.result === 'pass'
  );

  return (
    <div className="space-y-6">
      <PageHead icon="team" label="Hiring" title="Candidates.">Every registration, with the tests behind it.</PageHead>
      <SubTabs tab={tab} setTab={setTab} />

      <div className="wv-toolbar">
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
          <Input aria-label="Search candidates" placeholder="Name or email" className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <button type="button" className="wv-filter" aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>All</button>
        <button type="button" className="wv-filter" aria-pressed={filter === 'success'} onClick={() => setFilter('success')}>Passed their last test</button>
        <div className="wv-toolbar__end"><ViewToggle view={view} onChange={setView} /></div>
      </div>

      {usersLoading ? (
        <div className="h-72 rounded-card bg-muted animate-pulse" aria-label="Loading" />
      ) : shown.length === 0 ? (
        <EmptyState figure={search || filter !== 'all' ? "searching" : "empty"} title={search || filter !== 'all' ? "No candidates match." : "No candidates yet."}
          action={(search || filter !== 'all') && <Button variant="outline" onClick={() => { setSearch(''); setFilter('all'); }}>Clear filters</Button>}>
          {search || filter !== 'all' ? "Try another name or email." : "People appear here as soon as they register."}
        </EmptyState>
      ) : view === 'table' ? (
        <DataTable
          label="Candidates"
          rows={shown}
          rowKey={(u) => u._id}
          columns={[
            { key: "who", head: "Candidate", cell: (u) => <Person u={u} /> },
            { key: "target", head: "Target department", cell: (u) => targetName(u) || "—" },
            { key: "last", head: "Last test", cell: (u) => u.recent_activity ? (
              <>
                {u.recent_activity.department_name}
                <span className="block text-sm text-muted-foreground whitespace-nowrap">{formatDate(u.recent_activity.submitted_at)}</span>
              </>
            ) : <span className="text-muted-foreground">No test yet</span> },
            { key: "result", head: "Result", cell: (u) => <LastResult u={u} /> },
            { key: "cv", head: "CV", cell: (u) => u.cv?.filename
              ? <Link to={u.cv.url} target="_blank" className="font-semibold text-primary hover:underline underline-offset-4">Open CV</Link>
              : "—" },
            { key: "actions", head: "Actions", actions: true, cell: (u) => <Button variant="outline" size="sm" onClick={() => setSelectedUser(u)}>View record</Button> },
          ]}
          foot={<span>{shown.length} candidate{shown.length === 1 ? "" : "s"} shown, page {page} of {totalPages}</span>}
          minWidth={820}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {shown.map((u) => (
            <article key={u._id} className="rounded-card bg-card shadow-resting hover:shadow-raised transition-shadow p-6 flex flex-col">
              <Person u={u} />
              <div className="flex items-center gap-3 mt-5 border-t border-border pt-4">
                <FlatIcon name={departmentIcon(u.recent_activity?.department_name ?? targetName(u))} className="w-10 h-10" />
                <div className="min-w-0 flex-1">
                  <p className="text-foreground">{u.recent_activity?.department_name ?? targetName(u) ?? "No department"}</p>
                  <p className="text-sm text-muted-foreground">{u.recent_activity ? `Tested ${formatDate(u.recent_activity.submitted_at)}` : "No test yet"}</p>
                </div>
                <LastResult u={u} />
              </div>
              <div className="mt-auto flex gap-2 pt-5">
                <Button variant="outline" className="flex-1" onClick={() => setSelectedUser(u)}>View record</Button>
                {u.cv?.filename && <Button variant="outline" asChild><Link to={u.cv.url} target="_blank">Open CV</Link></Button>}
              </div>
            </article>
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <Pagination className="mt-2">
          <PaginationPrevious
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1}
          />
          <PaginationContent>
            {getPageNumbers().map((num) => (
              <PaginationItem key={num}>
                <PaginationLink
                  isActive={num === page}
                  onClick={() => setPage(num)}
                >
                  {num}
                </PaginationLink>
              </PaginationItem>
            ))}
          </PaginationContent>
          <PaginationNext
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page === totalPages}
          />
        </Pagination>
      )}

      {/* Performance Modal */}
      {(selectedUser?._id && !assessmentHistoryLoading && !candidateSkillsLoading) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-commit/50 backdrop-blur-sm p-4" onClick={() => setSelectedUser(() => ({} as CandidateAct))}>
            <div className="bg-white rounded-xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col animate-in zoom-in-95 duration-200" onClick={e => e.stopPropagation()}>
                <div className="p-6 border-b border-border flex justify-between items-center bg-background/50">
                    <div className="flex items-center gap-4">
                        <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center text-foreground-secondary font-bold">
                            {selectedUser.full_name.split(' ').map(n => n[0]).join('').substring(0,2).toUpperCase()}
                        </div>
                        <div>
                            <h3 className="text-lg font-bold text-foreground">{selectedUser.full_name}</h3>
                            <p className="text-sm text-muted-foreground">{targetName(selectedUser) || "No department"}</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button onClick={handleInvite} className="bg-primary hover:bg-primary-pressed text-white">
                          <Send className="w-4 h-4 mr-2" /> Invite to interview
                      </Button>
                      <Button variant="ghost" size="icon" aria-label="Close" onClick={() => setSelectedUser(() => ({} as CandidateAct))}>
                          <X className="w-5 h-5 text-muted-foreground hover:text-foreground" />
                      </Button>
                    </div>
                </div>
                
                <div className="p-6 overflow-y-auto custom-scrollbar space-y-8">
                    {/* Stats Row */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div className="bg-background p-4 rounded-xl border border-border">
                          <p className="text-xs text-muted-foreground uppercase font-semibold">Tests taken</p>
                          <p className="text-2xl font-bold text-foreground mt-1">{candidateSkills?.total_assessments || 0}</p>
                      </div>
                      <div className="bg-background p-4 rounded-xl border border-border">
                          <p className="text-xs text-muted-foreground uppercase font-semibold">Pass Rate</p>
                          <p className="text-2xl font-bold text-foreground mt-1">{candidateSkills?.pass_rate || 0}%</p>
                      </div>
                      <div className="bg-background p-4 rounded-xl border border-border">
                          <p className="text-xs text-muted-foreground uppercase font-semibold">Average score</p>
                          <p className="text-2xl font-bold text-foreground mt-1">{candidateSkills?.avg_score || 0}%</p>
                      </div>
                    </div>

                    {/* Skill Breakdown */}
                    <div>
                        <h4 className="text-sm font-bold text-foreground uppercase tracking-wider mb-4 flex items-center gap-2">
                            <TrendingUp className="w-4 h-4" /> Trait profile
                        </h4>
                        <div className="grid grid-cols-1 gap-4">
                            {
                            candidateSkillsLoading  ? Array.from({ length: 5 }).map((_, idx) => <SkillStatSkeleton key={idx} />) :
                            candidateSkills?.skills?.map((stat) => (
                                <div key={stat.skill_id} className="space-y-1.5">
                                    <div className="flex justify-between text-sm">
                                        <span className="font-medium text-foreground-secondary">{stat.skill_name}</span>
                                        <span className="text-muted-foreground tabular-nums">{Math.round(stat?.percentage ?? 0)}%</span>
                                    </div>
                                    <div className="h-2.5 w-full bg-muted rounded-full overflow-hidden">
                                        <div 
                                            className="h-full rounded-full bg-primary"
                                            style={{ width: `${stat?.percentage || 0}%` }}
                                        />
                                    </div>
                                    {stat?.message && <p className="text-[10px] text-muted-foreground">Not yet tested</p>}
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* History Table */}
                    <div>
                        <h4 className="text-sm font-bold text-foreground uppercase tracking-wider mb-4 flex items-center gap-2">
                            <Briefcase className="w-4 h-4" /> Test history
                        </h4>
                        <div className="border rounded-lg overflow-x-auto">
                            <table className="w-full min-w-[560px] text-sm text-left">
                                <thead className="bg-background text-muted-foreground font-medium">
                                    <tr>
                                        <th className="px-4 py-3">Date</th>
                                        <th className="px-4 py-3">Context</th>
                                        <th className="px-4 py-3">Score</th>
                                        <th className="px-4 py-3 text-right">Result</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border">
                                    {
                                    assessmentHistoryLoading ?  Array.from({ length: 5 }).map((_, idx) => <AssessmentRowSkeleton key={idx} />) :
                                    assessmentHistory?.length === 0 ? (
                                        <tr><td colSpan={4} className="px-4 py-8 text-left text-muted-foreground">No history available</td></tr>
                                    ) : (
                                        assessmentHistory?.map((a,idx) => {
                                            const hasBreakdown = !!a.skills?.length;
                                            const open = expandedHistory === idx;
                                            return (
                                            <Fragment key={idx}>
                                            <tr className={`hover:bg-background/50 ${hasBreakdown ? 'cursor-pointer' : ''}`}
                                                onClick={() => hasBreakdown && setExpandedHistory(open ? null : idx)}>
                                                <td className="px-4 py-3 text-foreground-secondary">{new Date(a.date).toLocaleDateString()}</td>
                                                <td className="px-4 py-3 font-medium text-foreground">
                                                    {a.department_name}
                                                    {a.job_name && <span className="ml-2 text-xs font-normal text-muted-foreground bg-muted px-1.5 py-0.5 rounded">Job App</span>}
                                                </td>
                                                <td className="px-4 py-3 text-foreground-secondary">
                                                    <span className="inline-flex items-center gap-1.5">
                                                        {a.score} ({a.percentage}%)
                                                        {hasBreakdown && <ChevronDown className={`w-3.5 h-3.5 text-muted-foreground transition-transform ${open ? 'rotate-180' : ''}`} />}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3 text-right">
                                                    <Badge variant={a.result == "pass" ? "success" : "destructive"}>
                                                        {a.result == "pass"  ? "Passed" : "Not passed"}
                                                    </Badge>
                                                </td>
                                            </tr>
                                            {open && hasBreakdown && (
                                                <tr className="bg-background/60">
                                                    <td colSpan={4} className="px-4 py-4">
                                                        <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-3">Score breakdown by category</p>
                                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2.5">
                                                            {a.skills!.map((sk) => (
                                                                <div key={sk.skill_name} className="space-y-1">
                                                                    <div className="flex justify-between text-xs">
                                                                        <span className="text-foreground-secondary">{sk.skill_name}</span>
                                                                        <span className="font-semibold text-foreground tabular-nums">{sk.percentage}%</span>
                                                                    </div>
                                                                    <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
                                                                        <div className="h-full rounded-full bg-primary" style={{ width: `${sk.percentage}%` }} />
                                                                    </div>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </td>
                                                </tr>
                                            )}
                                            </Fragment>
                                            );
                                        })
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            </div>
        </div>
      )}
    </div>
  );
};


export default UserManagementModule

// The department arrives as its name or as the whole record.
const targetName = (u: CandidateAct) =>
  typeof u.target_department === "string" ? u.target_department : (u.target_department as Department | undefined)?.department_name;

const Person = ({ u }: { u: CandidateAct }) => (
  <div className="flex items-center gap-3 min-w-0">
    <span className="w-10 h-10 rounded-full bg-accent text-primary flex items-center justify-center font-semibold text-sm shrink-0">
      {u.full_name.split(' ').map((n) => n[0]).join('').substring(0, 2).toUpperCase()}
    </span>
    <div className="min-w-0">
      <p className="font-semibold text-foreground truncate">{u.full_name}</p>
      <p className="text-sm text-muted-foreground truncate">{u.email}</p>
    </div>
  </div>
);

const LastResult = ({ u }: { u: CandidateAct }) =>
  !u.recent_activity ? <Badge variant="outline">Not tested</Badge> : (
    <Badge variant={u.recent_activity.result === "pass" ? "success" : "destructive"}>
      {u.recent_activity.result === "pass" ? "Passed" : "Not passed"}
    </Badge>
  );

function SubTabs({ tab, setTab }: { tab: 'directory' | 'pool'; setTab: (t: 'directory' | 'pool') => void }) {
  return (
    <div className="flex gap-2 border-b border-border">
      <button
        onClick={() => setTab('directory')}
        className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 -mb-px ${tab === 'directory' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'}`}
      >
        <Users className="w-4 h-4" /> Directory
      </button>
      <button
        onClick={() => setTab('pool')}
        className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 -mb-px ${tab === 'pool' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'}`}
      >
        <Star className="w-4 h-4" /> Talent pool
      </button>
    </div>
  );
}


function AssessmentRowSkeleton() {
  return (
    <tr className="animate-pulse hover:bg-background/50">
      <td className="px-4 py-3">
        <Skeleton className="h-4 w-24" />
      </td>
      <td className="px-4 py-3">
        <Skeleton className="h-4 w-48" />
      </td>
      <td className="px-4 py-3">
        <Skeleton className="h-4 w-16" />
      </td>
      <td className="px-4 py-3 text-right">
        <Skeleton className="h-5 w-12 rounded-full" />
      </td>
    </tr>
  );
}


function SkillStatSkeleton() {
  return (
    <div className="space-y-1.5 animate-pulse">
      {/* Name and percentage row */}
      <div className="flex justify-between text-sm">
        <div className="h-3 w-24 bg-muted rounded"></div>
        <div className="h-3 w-10 bg-muted rounded"></div>
      </div>

      {/* Progress bar */}
      <div className="h-2.5 w-full bg-muted rounded-full overflow-hidden">
        <div className="h-full w-3/4 bg-(--wv-border) rounded-full"></div>
      </div>

      {/* Optional message */}
      <div className="h-3 w-16 bg-muted rounded text-[10px]"></div>
    </div>
  );
}