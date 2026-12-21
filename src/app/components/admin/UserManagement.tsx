import { Tabs } from "../brand/Tabs";
import { useEffect, useState } from "react";
import { Input } from "../ui/input";
import { FlatIcon, Search, departmentIcon } from "../brand/icons";
import { DataTable } from "../brand/DataTable";
import { EmptyState } from "../brand/EmptyState";
import { FilterChips, FilterPanel } from "../brand/FilterPanel";
import { LoadingCards, LoadingTable } from "../brand/Loader";
import { PageHead } from "../brand/PageHead";
import { ViewToggle, useViewMode } from "../brand/ViewToggle";
import { Button } from "../ui/button";
import { Badge } from "../ui/badge";
import { useCandidates } from "../../hooks/useCandidates";
import type { CandidateAct } from "../../hooks/useCandidates";
import { useAuth } from "../../context/AuthContext";
import type { Department } from "../../interface/settings.interface";
import { Pagination, PaginationContent, PaginationItem, PaginationLink, PaginationNext, PaginationPrevious } from "../ui/pagination";
import { CandidateRecord, type RecordPane } from "./CandidateRecord";
import TalentPool from "./TalentPool";
import { formatDate } from "../../lib/format";

const UserManagementModule: React.FC = () => {
  const {user} = useAuth()
  const [filter, setFilter] = useState<'all' | 'success'>('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1)
  const [debouncedSearch, setDebouncedSearch] = useState(search);
  const limit = 20
  const [record, setRecord] = useState<{ of: CandidateAct; start: RecordPane } | null>(null);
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
  useEffect(() => {
    const handler = setTimeout(() =>{
      setDebouncedSearch(search)
      setPage(1)
    }, 300);
    return () => clearTimeout(handler);
  }, [search]);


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

      <FilterPanel
        list="candidates"
        start={(
          <div className="relative w-full">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
            <Input aria-label="Search candidates" placeholder="Name or email" className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
        )}
        end={<ViewToggle view={view} onChange={setView} />}
        applied={filter === 'success' ? ["Passed their last test"] : []}
        onClear={() => setFilter('all')}
      >
        <FilterChips label="Last test" value={filter} onChange={setFilter} options={[{ value: 'all', label: 'Any result' }, { value: 'success', label: 'Passed' }]} />
      </FilterPanel>

      {usersLoading ? (
        view === "table" ? <LoadingTable label="Loading candidates" /> : <LoadingCards label="Loading candidates" />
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
              ? <button type="button" onClick={() => setRecord({ of: u, start: "cv" })} className="font-semibold text-primary hover:underline underline-offset-4">Open CV</button>
              : "—" },
            { key: "actions", head: "Actions", actions: true, cell: (u) => <Button variant="outline" size="sm" onClick={() => setRecord({ of: u, start: "analysis" })}>View record</Button> },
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
                <Button variant="outline" className="flex-1" onClick={() => setRecord({ of: u, start: "analysis" })}>View record</Button>
                {u.cv?.filename && <Button variant="outline" onClick={() => setRecord({ of: u, start: "cv" })}>Open CV</Button>}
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

      {record && <CandidateRecord of={record.of} start={record.start} onClose={() => setRecord(null)} />}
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

const SubTabs = ({ tab, setTab }: { tab: 'directory' | 'pool'; setTab: (t: 'directory' | 'pool') => void }) => (
  <Tabs label="Candidates" value={tab} onChange={setTab} tabs={[{ value: "directory", label: "Directory", icon: "team" }, { value: "pool", label: "Talent pool", icon: "star" }]} />
);

