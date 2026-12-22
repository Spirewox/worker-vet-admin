import { useEffect, useState } from "react";
import { useAdminPermissions } from "../../lib/adminLevel";
import { Link } from "react-router-dom";
import { useEmployees } from "../../hooks/useHiring";
import type { Employee } from "../../interface/hiring.interface";
import { formatDate } from "../../lib/format";
import { ratingOf } from "../../lib/hiring";
import { DataTable } from "../brand/DataTable";
import { EmptyState } from "../brand/EmptyState";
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

const EmployeesModule = () => {
  const { canManageHiring } = useAdminPermissions();
  const [view, setView] = useViewMode("employees", "table");
  const [part, setPart] = useState<"working" | "left">("working");
  const [typed, setTyped] = useState("");
  const [search, setSearch] = useState("");
  useEffect(() => { const t = setTimeout(() => setSearch(typed.trim()), 400); return () => clearTimeout(t); }, [typed]);
  const [hiring, setHiring] = useState(false);
  const { data, isLoading, isError, refetch } = useEmployees(search ? { search } : {});
  const of = (p: typeof part) => (data ?? []).filter((e) => !!e.ended_on === (p === "left"));
  const shown = of(part);
  const tab = (value: typeof part, label: string) => ({ value, label: data ? `${label} (${of(value).length})` : label });
  const open = (e: Employee) => <Button asChild variant="outline" size="sm"><Link to={`/admin/employees/${e._id}`} aria-label={`Open the record of ${e.candidate.full_name}`}>Open the record</Link></Button>;

  return (
    <div className="space-y-6">
      <PageHead icon="company" label="Hiring" title="Employees." action={canManageHiring && <Button onClick={() => setHiring(true)}><Plus className="w-4 h-4" /> Record a hire</Button>}>
        How the people hired through Workervet behave at work, beside how they tested.
      </PageHead>
      <div className="wv-toolbar">
        <Tabs label="Employees" value={part} onChange={setPart} tabs={[tab("working", "Working"), tab("left", "Left the job")]} />
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
          <Input className="pl-9" aria-label="Search employees" placeholder="Name, job or employer" value={typed} onChange={(e) => setTyped(e.target.value)} />
        </div>
        <div className="wv-toolbar__end"><ViewToggle view={view} onChange={setView} /></div>
      </div>

      {isLoading ? <LoadingTable label="Loading employees" />
        : isError ? <EmptyState title="The employees did not load." action={<Button variant="outline" onClick={() => refetch()}>Try again</Button>}>Check your connection.</EmptyState>
        : !shown.length ? <EmptyState figure={search ? "searching" : "hired"} title={search ? "No employees match." : part === "working" ? "Nobody hired yet." : "Nobody has left."} action={search && <Button variant="outline" onClick={() => setTyped("")}>Clear the search</Button>}>{search ? "Try a name, a job or an employer." : part === "working" ? "A record starts here when an interview ends in a hire." : "The record of anyone who leaves is kept here."}</EmptyState>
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
