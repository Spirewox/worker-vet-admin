import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import { useAuth } from "../../context/AuthContext";
import { downloadCandidatesCsv, useCandidates, type CandidateFilters, type CandidateRow } from "../../hooks/useCandidates";
import { MAX_INVITES } from "../../hooks/useInvitations";
import { useFilters } from "../../hooks/useFilters";
import { useDepartments, useSkills } from "../../hooks/useSettings";
import { useAdminPermissions } from "../../lib/adminLevel";
import { formatExperience } from "../../lib/candidateProfile";
import { readableDay } from "../../lib/dateRange";
import { daysWords, ends, spanWords, typedNumber, type Allowed } from "../../lib/filters";
import { formatDate } from "../../lib/format";
import { STAGE, STAGES, percent } from "../../lib/pipeline";
import { DataTable } from "../brand/DataTable";
import { Dropdown } from "../brand/Dropdown";
import { EmptyState } from "../brand/EmptyState";
import { FilterSpan, SavedFilters, TypedInput } from "../brand/FilterFields";
import { FilterChips, FilterPanel, type AppliedFilter } from "../brand/FilterPanel";
import { Download, Search, Send } from "../brand/icons";
import { LoadingCards, LoadingTable } from "../brand/Loader";
import { PageHead } from "../brand/PageHead";
import { Tabs } from "../brand/Tabs";
import { ViewToggle, useViewMode } from "../brand/ViewToggle";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Checkbox } from "../ui/checkbox";
import { Input } from "../ui/input";
import { CandidateRecord, type RecordPane } from "./CandidateRecord";
import { InviteForm, type Invitee } from "./hiring/InviteForm";
import { PageControls } from "./hiring/PageControls";
import { StageBadge } from "./hiring/Stage";
import { TraitScores } from "./hiring/TraitScores";
import TalentPool from "./TalentPool";
import { isOn } from "../../lib/features";

type Part = "directory" | "pool";
type Result = "" | "pass" | "fail" | "not_taken";
type Stage = "" | NonNullable<CandidateFilters["status"]>;
const NONE = {
  department: "", result: "" as Result, status: "" as Stage, cv: "" as "" | "yes" | "no", min_score: "", max_score: "", skill: "", min_skill: "",
  tested_from: "", tested_to: "", location: "", min_experience: "", sort: "",
};
type Filters = typeof NONE;
const ANSWERS: Allowed<Filters> = { result: ["pass", "fail", "not_taken"], status: [...STAGES, "none"], cv: ["yes", "no"] };

const RESULTS: { value: Result; label: string }[] = [{ value: "", label: "Any" }, { value: "pass", label: "Passed" }, { value: "fail", label: "Not passed" }, { value: "not_taken", label: "Not tested" }];
const SORTS = [
  { value: "last_submitted", label: "Newest test" }, { value: "best_score", label: "Best score" }, { value: "name", label: "Name" }, { value: "experience", label: "Experience" }, { value: "registered", label: "Newest to register" },
];
/** Only what is filled in is sent, and a range goes the right way round. */
const asked = (f: Filters, search: string): CandidateFilters => {
  const [min_score, max_score] = ends(typedNumber(f.min_score), typedNumber(f.max_score));
  const [submitted_from, submitted_to] = ends(f.tested_from || undefined, f.tested_to || undefined);
  return {
    search: search || undefined, department: f.department || undefined, result: f.result || undefined, status: f.status || undefined, has_cv: f.cv ? f.cv === "yes" : undefined,
    min_score, max_score, submitted_from, submitted_to, skill: f.skill || undefined, min_skill: f.skill ? typedNumber(f.min_skill) : undefined,
    location: f.location.trim() || undefined, min_experience: typedNumber(f.min_experience),
  };
};

const UserManagementModule: React.FC = () => {
  const [part, setPart] = useState<Part>("directory");
  return (
    <div className="space-y-6">
      <PageHead icon="team" label="Hiring" title="Candidates.">{part === "pool" ? "Everyone who has passed a test, ready to shortlist." : "Every registration, with the tests behind it."}</PageHead>
      {isOn("talentPool") && <Tabs label="Candidates" value={part} onChange={setPart} tabs={[{ value: "directory", label: "Directory", icon: "team" }, { value: "pool", label: "Talent pool", icon: "star" }]} />}
      {part === "pool" && isOn("talentPool") ? <TalentPool /> : <Directory />}
    </div>
  );
};
export default UserManagementModule;

const Directory = () => {
  const { user } = useAuth();
  const { canManageHiring } = useAdminPermissions();
  const { data: departments } = useDepartments();
  const { data: skills } = useSkills();
  const { f, set, clear, query, use } = useFilters(NONE, ANSWERS);
  const [typed, setTyped] = useState("");
  const [search, setSearch] = useState("");
  const [limit, setLimit] = useState(20);
  const [view, setView] = useViewMode("candidates", "table");
  const [picked, setPicked] = useState<Invitee[]>([]);
  const [inviting, setInviting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [record, setRecord] = useState<{ of: CandidateRow; start: RecordPane; attempt?: string | null } | null>(null);

  useEffect(() => { const t = setTimeout(() => setSearch(typed.trim()), 300); return () => clearTimeout(t); }, [typed]);

  const trait = skills?.find((s) => s._id === f.skill)?.skill_name;
  const byTrait = `skill:${f.skill}`;
  const sorts = trait ? [...SORTS, { value: byTrait, label: `Best in ${trait}` }] : SORTS;
  const sort = SORTS.some((s) => s.value === f.sort) || (f.skill && f.sort === byTrait) ? f.sort : SORTS[0].value;
  const order = sort === "name" ? "asc" as const : "desc" as const;
  const sent = asked(f, search);
  // The page belongs to the list it was opened on. Another list starts at its first.
  const listed = `${query}|${search}|${limit}`;
  const [opened, setOpened] = useState({ listed, page: 1 });
  const page = opened.listed === listed ? opened.page : 1;
  const setPage = (n: number) => setOpened({ listed, page: n });
  const { data, isLoading, error, refetch } = useCandidates({ enabled: user?.role === "admin", ...sent, sort, order, page, limit });
  const rows = data?.data ?? [];
  const total = data?.meta.total ?? 0;
  const score = spanWords(f.min_score, f.max_score, (n) => `${n}%`);
  const tested = daysWords(f.tested_from, f.tested_to, readableDay);
  const applied: AppliedFilter[] = [
    ...(f.department ? [{ label: departments?.find((d) => d._id === f.department)?.department_name ?? "Department", clear: () => set({ department: "" }) }] : []),
    ...(f.result ? [{ label: RESULTS.find((r) => r.value === f.result)?.label ?? "", clear: () => set({ result: "" }) }] : []),
    ...(f.status ? [{ label: f.status === "none" ? "Not applied" : STAGE[f.status], clear: () => set({ status: "" }) }] : []),
    ...(f.cv ? [{ label: f.cv === "yes" ? "Has a CV" : "No CV", clear: () => set({ cv: "" }) }] : []),
    ...(score ? [{ label: `Score ${score}`, clear: () => set({ min_score: "", max_score: "" }) }] : []),
    ...(trait && typedNumber(f.min_skill) !== undefined ? [{ label: `${trait} ${f.min_skill}% or more`, clear: () => set({ skill: "", min_skill: "" }) }] : []),
    ...(tested ? [{ label: `Tested ${tested}`, clear: () => set({ tested_from: "", tested_to: "" }) }] : []),
    ...(f.location.trim() ? [{ label: f.location.trim(), clear: () => set({ location: "" }) }] : []),
    ...(typedNumber(f.min_experience) !== undefined ? [{ label: `${f.min_experience} ${f.min_experience === "1" ? "year" : "years"} or more`, clear: () => set({ min_experience: "" }) }] : []),
  ];
  const filtered = !!applied.length || !!search;
  const reset = () => { setTyped(""); setSearch(""); clear(); };

  const pick = (u: CandidateRow, on: boolean) => setPicked((now) => (on ? [...now, { _id: u._id, full_name: u.full_name }] : now.filter((p) => p._id !== u._id)));
  const Pick = ({ u }: { u: CandidateRow }) => {
    const on = picked.some((p) => p._id === u._id);
    return <label className="flex size-11 -m-3 items-center justify-center cursor-pointer"><Checkbox checked={on} disabled={!on && picked.length >= MAX_INVITES} aria-label={`Choose ${u.full_name}`} onCheckedChange={(v) => pick(u, v === true)} /></label>;
  };
  const save = async () => {
    setSaving(true);
    try { await downloadCandidatesCsv({ ...sent, sort, order }); } catch (e) { toast.error(e instanceof Error ? e.message : "The file was not made. Try again."); } finally { setSaving(false); }
  };

  return (
    <div className="space-y-6">
      <FilterPanel list="candidates" applied={applied} onClear={clear} found={data && `${total.toLocaleString()} ${total === 1 ? "candidate" : "candidates"}`}
        start={(
          <div className="relative w-full">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
            <Input aria-label="Search candidates" placeholder="Name, email, phone or location" className="pl-9" value={typed} onChange={(e) => setTyped(e.target.value)} />
          </div>
        )}
        end={<><Button variant="outline" onClick={save} disabled={saving || !total}><Download className="w-4 h-4" /> {saving ? "Making the file" : "Export"}</Button><ViewToggle view={view} onChange={setView} /></>}
        foot={<SavedFilters list="candidates" query={query} filtered={!!applied.length} onUse={use} />}>
        <label className="wv-filters__field"><span>Department</span><Dropdown value={f.department} onChange={(department) => set({ department })} options={[{ value: "", label: "All departments" }, ...(departments ?? []).map((d) => ({ value: d._id, label: d.department_name }))]} /></label>
        <label className="wv-filters__field"><span>Stage</span><Dropdown<Stage> value={f.status} onChange={(status) => set({ status })} options={[{ value: "", label: "Any stage" }, ...STAGES.map((s) => ({ value: s, label: STAGE[s] })), { value: "none", label: "Not applied" }]} /></label>
        <label className="wv-filters__field"><span>Location</span><TypedInput placeholder="Lagos" value={f.location} onChange={(location) => set({ location })} /></label>
        <label className="wv-filters__field"><span>Sort by</span><Dropdown value={sort} onChange={(v) => set({ sort: v === SORTS[0].value ? "" : v })} options={sorts} /></label>
        <FilterSpan label="Best score (%)" min={0} max={100} from={f.min_score} to={f.max_score} onChange={(c) => set({ ...(c.from !== undefined && { min_score: c.from }), ...(c.to !== undefined && { max_score: c.to }) })} />
        <label className="wv-filters__field"><span>Trait</span><Dropdown value={f.skill} onChange={(skill) => set({ skill, ...(!skill && { min_skill: "" }) })} options={[{ value: "", label: "Any trait" }, ...(skills ?? []).filter((s) => s.is_active !== false).map((s) => ({ value: s._id, label: s.skill_name }))]} /></label>
        <label className="wv-filters__field"><span>Lowest in that trait (%)</span><TypedInput type="number" min={0} max={100} disabled={!f.skill} value={f.min_skill} onChange={(min_skill) => set({ min_skill })} /></label>
        <label className="wv-filters__field"><span>Years of experience, at least</span><TypedInput type="number" min={0} max={60} value={f.min_experience} onChange={(min_experience) => set({ min_experience })} /></label>
        <FilterChips label="CV" value={f.cv} onChange={(cv) => set({ cv })} options={[{ value: "", label: "Any" }, { value: "yes", label: "Has a CV" }, { value: "no", label: "No CV" }]} />
        <FilterSpan label="Last tested" days from={f.tested_from} to={f.tested_to} onChange={(c) => set({ ...(c.from !== undefined && { tested_from: c.from }), ...(c.to !== undefined && { tested_to: c.to }) })} />
        <FilterChips label="Best result" value={f.result} onChange={(result) => set({ result })} options={RESULTS} />
      </FilterPanel>

      {!!picked.length && (
        <div className="flex flex-wrap items-center gap-2 rounded-control bg-accent px-4 py-3">
          <p className="font-semibold mr-auto" role="status">{picked.length} chosen</p>
          <Button variant="ghost" onClick={() => setPicked([])}>Clear</Button>
          <Button onClick={() => setInviting(true)}><Send className="w-4 h-4" /> Invite to a job</Button>
        </div>
      )}

      {isLoading ? (view === "table" ? <LoadingTable label="Loading candidates" /> : <LoadingCards label="Loading candidates" />)
        : error ? <EmptyState title="The candidates did not load." action={<Button variant="outline" onClick={() => refetch()}>Try again</Button>}>{error.message}</EmptyState>
        : !rows.length ? (
          <EmptyState figure={filtered ? "searching" : "empty"} title={filtered ? "No candidates match." : "No candidates yet."} action={filtered && <Button variant="outline" onClick={reset}>Clear filters</Button>}>
            {filtered ? "Try another name, or fewer filters." : "People appear here as soon as they register."}
          </EmptyState>
        ) : view === "table" ? (
          <DataTable label="Candidates" rows={rows} rowKey={(u) => u._id} minWidth={960}
            columns={[
              ...(canManageHiring ? [{ key: "pick", head: "Choose", cell: (u: CandidateRow) => <Pick u={u} /> }] : []),
              { key: "who", head: "Candidate", cell: (u) => <Person u={u} onOpen={() => setRecord({ of: u, start: "analysis" })} /> },
              { key: "target", head: "Target department", cell: (u) => u.target_department?.department_name ?? "—" },
              { key: "best", head: "Best score", cell: (u) => <Best u={u} onOpen={() => setRecord({ of: u, start: "tests", attempt: u.best_attempt_id })} /> },
              { key: "last", head: "Last test", cell: (u) => <span className="text-muted-foreground whitespace-nowrap">{u.last_submitted_at ? formatDate(u.last_submitted_at) : "—"}</span> },
              { key: "stage", head: "Stage", cell: (u) => <StageBadge status={u.pipeline_status} /> },
              { key: "actions", head: "Actions", actions: true, cell: (u) => (
                <>
                  {u.cv?.filename && <Button variant="outline" size="sm" onClick={() => setRecord({ of: u, start: "cv" })}>Open CV</Button>}
                  <Button variant="outline" size="sm" onClick={() => setRecord({ of: u, start: "analysis" })}>View record</Button>
                </>
              ) },
            ]} />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {rows.map((u) => (
              <article key={u._id} className="rounded-card bg-card shadow-resting hover:shadow-raised transition-shadow p-6 flex flex-col gap-5">
                <div className="flex items-start justify-between gap-3"><Person u={u} onOpen={() => setRecord({ of: u, start: "analysis" })} />{canManageHiring && <Pick u={u} />}</div>
                <div className="flex items-start justify-between gap-3 border-t border-border pt-4">
                  <Best u={u} onOpen={() => setRecord({ of: u, start: "tests", attempt: u.best_attempt_id })} />
                  <StageBadge status={u.pipeline_status} />
                </div>
                <TraitScores skills={u.skills} first={f.skill} />
                <div className="mt-auto flex gap-2">
                  <Button variant="outline" className="flex-1" onClick={() => setRecord({ of: u, start: "analysis" })}>View record</Button>
                  {u.cv?.filename && <Button variant="outline" onClick={() => setRecord({ of: u, start: "cv" })}>Open CV</Button>}
                </div>
              </article>
            ))}
          </div>
        )}
      {!!rows.length && <PageControls page={page} totalPages={data?.meta.totalPages ?? 1} total={total} limit={limit} noun="candidates" onPage={setPage} onLimit={setLimit} />}

      {inviting && <InviteForm to={picked} onClose={() => setInviting(false)} onSent={() => setPicked([])} />}
      {record && <CandidateRecord of={record.of} start={record.start} attempt={record.attempt} onClose={() => setRecord(null)} />}
    </div>
  );
};

const Person = ({ u, onOpen }: { u: CandidateRow; onOpen: () => void }) => (
  <div className="flex items-center gap-3 min-w-0">
    <span className="w-10 h-10 rounded-full bg-accent text-primary flex items-center justify-center font-semibold text-sm shrink-0">
      {u.full_name.split(" ").map((n) => n[0]).join("").substring(0, 2).toUpperCase()}
    </span>
    <div className="min-w-0">
      <button type="button" onClick={onOpen} className="block max-w-full truncate text-left font-semibold text-foreground hover:text-primary hover:underline underline-offset-4">{u.full_name}</button>
      <p className="text-sm text-muted-foreground truncate">{u.email}</p>
      {(u.location || u.years_experience != null) && <p className="text-sm text-muted-foreground truncate">{[u.location, formatExperience(u.years_experience)].filter(Boolean).join(", ")}</p>}
    </div>
  </div>
);

const Best = ({ u, onOpen }: { u: CandidateRow; onOpen: () => void }) => u.best_score == null ? <Badge variant="outline">Not tested</Badge> : (
  <div className="space-y-1">
    <button type="button" onClick={onOpen} aria-label={`See the answers of ${u.full_name}`} className="font-semibold tabular-nums text-primary hover:underline underline-offset-4">{percent(u.best_score)}</button>
    <p><Badge variant={u.best_result === "pass" ? "success" : "destructive"}>{u.best_result === "pass" ? "Passed" : "Not passed"}</Badge></p>
    {u.score_department && <p className="text-sm text-muted-foreground">{u.score_department.department_name}</p>}
  </div>
);
