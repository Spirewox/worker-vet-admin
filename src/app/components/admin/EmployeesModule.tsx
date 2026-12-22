import { useEffect, useState } from "react";
import { useAdminPermissions } from "../../lib/adminLevel";
import { Link } from "react-router-dom";
import { useEmployees } from "../../hooks/useHiring";
import type { Employee, LeavingWay } from "../../interface/hiring.interface";
import { formatDate } from "../../lib/format";
import { choicesFrom, daysWords, spanWords } from "../../lib/filters";
import { LEAVING, ratingOf } from "../../lib/hiring";
import { RATE_EVERY } from "../../lib/hiringStats";
import { NO_EMPLOYEE_FILTERS, WAYS, employeeAnswers, isEmployeeWanted, sortEmployees, type EmployeeFilters } from "../../lib/listFilters";
import { readableDay } from "../../lib/dateRange";
import { useFilters } from "../../hooks/useFilters";
import { DataTable } from "../brand/DataTable";
import { Dropdown } from "../brand/Dropdown";
import { EmptyState } from "../brand/EmptyState";
import { FilterMany, FilterSpan, SavedFilters } from "../brand/FilterFields";
import { FilterChips, FilterPanel, type AppliedFilter } from "../brand/FilterPanel";
import { Plus, Search } from "../brand/icons";
import { LoadingTable } from "../brand/Loader";
import { PageHead } from "../brand/PageHead";
import { Tabs } from "../brand/Tabs";
import { ViewToggle, useViewMode } from "../brand/ViewToggle";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { HiringFlow } from "./HiringFlow";

const lastRated = (e: Employee) => e.entries.filter((x) => x.kind === "review").map((x) => x.on).sort().at(-1);
export const Rating = ({ of: e }: { of: Employee }) => {
  const rating = ratingOf(e);
  return rating == null ? <span className="text-muted-foreground">Not rated yet</span> : <span className="font-semibold tabular-nums">{rating.toFixed(1)} of 5</span>;
};
export const WorkStanding = ({ of: e }: { of: Employee }) => <Badge variant={e.ended_on ? "outline" : "success"}>{e.ended_on ? "Left the job" : "Working"}</Badge>;

const SORTS: { value: EmployeeFilters["sort"]; label: string }[] = [
  { value: "", label: "Last to start" }, { value: "longest", label: "First to start" }, { value: "high", label: "Highest rating" },
  { value: "low", label: "Lowest rating" }, { value: "rated", label: "Rated longest ago" }, { value: "name", label: "Name" },
];
const RATED = { yes: "Rated", no: "Not rated yet", due: `Not rated in ${RATE_EVERY} days` };

const EmployeesModule = () => {
  const { canManageHiring, level } = useAdminPermissions();
  const isOwner = level === "owner";
  const { f, set, clear, query, use } = useFilters(NO_EMPLOYEE_FILTERS, employeeAnswers(isOwner));
  const [view, setView] = useViewMode("employees", "table");
  const [part, setPart] = useState<"working" | "left">("working");
  const [typed, setTyped] = useState("");
  const [search, setSearch] = useState("");
  useEffect(() => { const t = setTimeout(() => setSearch(typed.trim()), 400); return () => clearTimeout(t); }, [typed]);
  const [hiring, setHiring] = useState(false);
  const { data, isLoading, isError, refetch } = useEmployees(search ? { search } : {});
  const all = data ?? [];
  const inPart = (p: typeof part) => all.filter((e) => !!e.ended_on === (p === "left"));
  const of = (p: typeof part) => inPart(p).filter((e) => isEmployeeWanted(e, f));
  const shown = sortEmployees(of(part), f);
  const left = part === "left";
  const traits = choicesFrom(all.flatMap((e) => [...e.test.map((t) => t.trait), ...e.entries.flatMap((x) => (x.kind === "review" ? x.ratings.map((r) => r.trait) : []))]));
  const rating = spanWords(f.low, f.high);
  const started = daysWords(f.from, f.to, readableDay);
  const ended = daysWords(f.left_from, f.left_to, readableDay);
  const applied: AppliedFilter[] = [
    ...f.job.map((v) => ({ label: v, clear: () => set({ job: f.job.filter((x) => x !== v) }) })),
    ...f.employer.map((v) => ({ label: v, clear: () => set({ employer: f.employer.filter((x) => x !== v) }) })),
    ...(started ? [{ label: `Started ${started}`, clear: () => set({ from: "", to: "" }) }] : []),
    ...(left && ended ? [{ label: `Left ${ended}`, clear: () => set({ left_from: "", left_to: "" }) }] : []),
    ...(left ? f.way.map((v) => ({ label: LEAVING[v as LeavingWay], clear: () => set({ way: f.way.filter((x) => x !== v) }) })) : []),
    ...(f.rated && !(left && f.rated === "due") ? [{ label: RATED[f.rated], clear: () => set({ rated: "" }) }] : []),
    ...(f.trait || rating ? [{ label: rating ? `${f.trait || "Character"} rated ${rating}` : `Rated on ${f.trait}`, clear: () => set({ trait: "", low: "", high: "" }) }] : []),
    ...(f.promoted ? [{ label: f.promoted === "yes" ? "Promoted" : "Never promoted", clear: () => set({ promoted: "" }) }] : []),
  ];
  const narrowed = !!search || !!applied.length;
  const reset = () => { setTyped(""); setSearch(""); clear(); };
  const tab = (value: typeof part, label: string) => ({ value, label: data ? `${label} (${of(value).length})` : label });
  const open = (e: Employee) => <Button asChild variant="outline" size="sm"><Link to={`/admin/employees/${e._id}`} aria-label={`Open the record of ${e.candidate.full_name}`}>Open the record</Link></Button>;

  return (
    <div className="space-y-6">
      <PageHead icon="company" label="Hiring" title="Employees." action={canManageHiring && <Button onClick={() => setHiring(true)}><Plus className="w-4 h-4" /> Record a hire</Button>}>
        How the people hired through Workervet behave at work, beside how they tested.
      </PageHead>
      <div className="wv-toolbar">
        <Tabs label="Employees" value={part} onChange={setPart} tabs={[tab("working", "Working"), tab("left", "Left the job")]} />
      </div>
      <FilterPanel list="employees" applied={applied} onClear={clear} found={data && `${shown.length} of ${inPart(part).length} ${inPart(part).length === 1 ? "employee" : "employees"}`}
        start={(
          <div className="relative w-full">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
            <Input className="pl-9" aria-label="Search employees" placeholder="Name, job or employer" value={typed} onChange={(e) => setTyped(e.target.value)} />
          </div>
        )}
        end={<ViewToggle view={view} onChange={setView} />}
        foot={<SavedFilters list="employees" query={query} filtered={!!applied.length} onUse={use} />}>
        <FilterMany label="Job" any="Any job" value={f.job} onChange={(job) => set({ job })} options={choicesFrom(all.map((e) => e.job_title))} />
        <FilterMany label="Employer" any="Any employer" value={f.employer} onChange={(employer) => set({ employer })} options={choicesFrom(all.map((e) => e.employer_name))} />
        <label className="wv-filters__field"><span>Trait at work</span><Dropdown value={f.trait} onChange={(trait) => set({ trait })} options={[{ value: "", label: "Character overall" }, ...traits]} /></label>
        <FilterSpan label="Rating, 1 to 5" min={1} max={5} step={0.1} from={f.low} to={f.high} onChange={(c) => set({ ...(c.from !== undefined && { low: c.from }), ...(c.to !== undefined && { high: c.to }) })} />
        <FilterSpan label="Started" days from={f.from} to={f.to} onChange={set} />
        {left && <FilterSpan label="Left" days from={f.left_from} to={f.left_to} onChange={(c) => set({ ...(c.from !== undefined && { left_from: c.from }), ...(c.to !== undefined && { left_to: c.to }) })} />}
        {left && isOwner && <FilterMany label="How they left" any="Any way" value={f.way} onChange={(way) => set({ way })} options={WAYS} />}
        <label className="wv-filters__field"><span>Sort by</span><Dropdown<EmployeeFilters["sort"]> value={f.sort} onChange={(sort) => set({ sort })} options={SORTS} /></label>
        <FilterChips<EmployeeFilters["rated"]> label="Ratings" value={left && f.rated === "due" ? "" : f.rated} onChange={(rated) => set({ rated })} options={[{ value: "", label: "Any" }, { value: "yes", label: RATED.yes }, { value: "no", label: RATED.no }, ...(left ? [] : [{ value: "due" as const, label: RATED.due }])]} />
        <FilterChips<EmployeeFilters["promoted"]> label="Promotion" value={f.promoted} onChange={(promoted) => set({ promoted })} options={[{ value: "", label: "Any" }, { value: "yes", label: "Promoted" }, { value: "no", label: "Never promoted" }]} />
      </FilterPanel>

      {isLoading ? <LoadingTable label="Loading employees" />
        : isError ? <EmptyState title="The employees did not load." action={<Button variant="outline" onClick={() => refetch()}>Try again</Button>}>Check your connection.</EmptyState>
        : !shown.length ? <EmptyState figure={narrowed ? "searching" : "hired"} title={narrowed ? "No employees match." : part === "working" ? "Nobody hired yet." : "Nobody has left."} action={narrowed && <Button variant="outline" onClick={reset}>Clear filters</Button>}>{narrowed ? "Try another name, or fewer filters." : part === "working" ? "A record starts here when an interview ends in a hire." : "The record of anyone who leaves is kept here."}</EmptyState>
        : view === "table" ? (
          <DataTable label="Employees" rows={shown} rowKey={(e) => e._id} foot={<span>{shown.length} on record</span>} columns={[
            { key: "who", head: "Employee", cell: (e) => <><p className="font-semibold text-foreground">{e.candidate.full_name}</p><p className="text-sm text-muted-foreground">{e.job_title}</p></> },
            { key: "employer", head: "Employer", cell: (e) => e.employer_name || "—" },
            { key: "since", head: part === "left" ? "Worked" : "Since", cell: (e) => <span className="text-muted-foreground whitespace-nowrap">{formatDate(e.started_on)}{e.ended_on && ` to ${formatDate(e.ended_on)}`}</span> },
            { key: "rating", head: "Character", cell: (e) => <><Rating of={e} />{lastRated(e) && <span className="block text-sm text-muted-foreground whitespace-nowrap">Rated {formatDate(lastRated(e))}</span>}</> },
            { key: "more", head: "Actions", actions: true, cell: open },
          ]} />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {shown.map((e) => (
              <article key={e._id} className="rounded-card bg-card shadow-resting p-6 flex flex-col">
                <div className="flex items-start justify-between gap-3"><h3 className="font-semibold min-w-0">{e.candidate.full_name}</h3><WorkStanding of={e} /></div>
                <p className="text-sm text-muted-foreground mt-1">{[e.job_title, e.employer_name].filter(Boolean).join(" at ")}</p>
                <p className="mt-5 text-lg"><Rating of={e} /></p>
                <p className="text-sm text-muted-foreground mt-1">{formatDate(e.started_on)}{e.ended_on ? ` to ${formatDate(e.ended_on)}` : " to now"}</p>
                <div className="mt-auto pt-5 [&>*]:w-full">{open(e)}</div>
              </article>
            ))}
          </div>
        )}
      {hiring && <HiringFlow start={{ step: "hire" }} onClose={() => setHiring(false)} />}
    </div>
  );
};
export default EmployeesModule;
