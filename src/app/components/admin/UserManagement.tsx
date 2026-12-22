import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import { useAuth } from "../../context/AuthContext";
import { downloadCandidatesCsv, useCandidates, type CandidateFilters, type CandidateRow } from "../../hooks/useCandidates";
import { MAX_INVITES } from "../../hooks/useInvitations";
import { useDepartments, useSkills } from "../../hooks/useSettings";
import { useAdminPermissions } from "../../lib/adminLevel";
import { formatExperience } from "../../lib/candidateProfile";
import { formatDate } from "../../lib/format";
import { STAGE, STAGES, percent } from "../../lib/pipeline";
import { DataTable } from "../brand/DataTable";
import { Dropdown } from "../brand/Dropdown";
import { EmptyState } from "../brand/EmptyState";
import { FilterChips, FilterPanel } from "../brand/FilterPanel";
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

type Part = "directory" | "pool";
type Result = "" | "pass" | "fail" | "not_taken";
type Stage = "" | NonNullable<CandidateFilters["status"]>;
const NONE = { search: "", department: "", result: "" as Result, status: "" as Stage, cv: "" as "" | "yes" | "no", min_score: "", skill: "", min_skill: "", location: "", min_experience: "" };
type Filters = typeof NONE;

const RESULTS: { value: Result; label: string }[] = [{ value: "", label: "Any" }, { value: "pass", label: "Passed" }, { value: "fail", label: "Not passed" }, { value: "not_taken", label: "Not tested" }];
const SORTS = [
  { value: "last_submitted", label: "Newest test" }, { value: "best_score", label: "Best score" }, { value: "name", label: "Name" }, { value: "experience", label: "Experience" }, { value: "registered", label: "Newest to register" },
];
const count = (text: string) => (text.trim() === "" || Number.isNaN(Number(text)) ? undefined : Number(text));

/** Only what is filled in is sent. */
const asked = (f: Filters): CandidateFilters => ({
  search: f.search.trim() || undefined, department: f.department || undefined, result: f.result || undefined, status: f.status || undefined, has_cv: f.cv ? f.cv === "yes" : undefined,
  min_score: count(f.min_score), skill: f.skill || undefined, min_skill: f.skill ? count(f.min_skill) : undefined, location: f.location.trim() || undefined, min_experience: count(f.min_experience),
});

const UserManagementModule: React.FC = () => {
  const [part, setPart] = useState<Part>("directory");
  return (
    <div className="space-y-6">
      <PageHead icon="team" label="Hiring" title="Candidates.">{part === "pool" ? "Everyone who has passed a test, ready to shortlist." : "Every registration, with the tests behind it."}</PageHead>
      <Tabs label="Candidates" value={part} onChange={setPart} tabs={[{ value: "directory", label: "Directory", icon: "team" }, { value: "pool", label: "Talent pool", icon: "star" }]} />
      {part === "pool" ? <TalentPool /> : <Directory />}
    </div>
  );
};
export default UserManagementModule;

const Directory = () => {
  const { user } = useAuth();
  const { canManageHiring } = useAdminPermissions();
  const { data: departments } = useDepartments();
  const { data: skills } = useSkills();
  const [draft, setDraft] = useState(NONE);
  const [sent, setSent] = useState<CandidateFilters>({});
  const [sort, setSort] = useState("last_submitted");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [view, setView] = useViewMode("candidates", "table");
  const [picked, setPicked] = useState<Invitee[]>([]);
  const [inviting, setInviting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [record, setRecord] = useState<{ of: CandidateRow; start: RecordPane; attempt?: string | null } | null>(null);

  useEffect(() => {
    const wait = setTimeout(() => { setSent(asked(draft)); setPage(1); }, 300);
    return () => clearTimeout(wait);
  }, [draft]);

  const order = sort === "name" ? "asc" as const : "desc" as const;
  const { data, isLoading, error, refetch } = useCandidates({ enabled: user?.role === "admin", ...sent, sort, order, page, limit });
  const rows = data?.data ?? [];
  const total = data?.meta.total ?? 0;
  const set = (more: Partial<Filters>) => setDraft((d) => ({ ...d, ...more }));
  const typed = (key: "min_score" | "min_skill" | "location" | "min_experience") => ({ value: draft[key], onChange: (e: React.ChangeEvent<HTMLInputElement>) => set({ [key]: e.target.value }) });
  const trait = skills?.find((s) => s._id === draft.skill)?.skill_name;
  const applied = [
    departments?.find((d) => d._id === draft.department)?.department_name,
    draft.result && RESULTS.find((r) => r.value === draft.result)?.label,
    draft.status && (draft.status === "none" ? "Not applied" : STAGE[draft.status]),
    draft.cv && (draft.cv === "yes" ? "Has a CV" : "No CV"),
    draft.min_score && `Score ${draft.min_score}% or more`,
    trait && draft.min_skill && `${trait} ${draft.min_skill}% or more`,
    draft.location.trim(),
    draft.min_experience && `${draft.min_experience} years or more`,
  ].filter((x): x is string => !!x);
  const filtered = !!applied.length || !!draft.search.trim();
  const clear = () => setDraft(NONE);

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
      <FilterPanel list="candidates" applied={applied} onClear={clear}
        start={(
          <div className="relative w-full">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
            <Input aria-label="Search candidates" placeholder="Name, email, phone or location" className="pl-9" value={draft.search} onChange={(e) => set({ search: e.target.value })} />
          </div>
        )}
        end={<><Button variant="outline" onClick={save} disabled={saving || !total}><Download className="w-4 h-4" /> {saving ? "Making the file" : "Export"}</Button><ViewToggle view={view} onChange={setView} /></>}>
        <label className="wv-filters__field"><span>Department</span><Dropdown value={draft.department} onChange={(department) => set({ department })} options={[{ value: "", label: "All departments" }, ...(departments ?? []).map((d) => ({ value: d._id, label: d.department_name }))]} /></label>
        <label className="wv-filters__field"><span>Stage</span><Dropdown<Stage> value={draft.status} onChange={(status) => set({ status })} options={[{ value: "", label: "Any stage" }, ...STAGES.map((s) => ({ value: s, label: STAGE[s] })), { value: "none", label: "Not applied" }]} /></label>
        <label className="wv-filters__field"><span>Sort by</span><Dropdown value={sort} onChange={(v) => { setSort(v); setPage(1); }} options={SORTS} /></label>
        <FilterChips label="Best result" value={draft.result} onChange={(result) => set({ result })} options={RESULTS} />
        <FilterChips label="CV" value={draft.cv} onChange={(cv) => set({ cv })} options={[{ value: "", label: "Any" }, { value: "yes", label: "Has a CV" }, { value: "no", label: "No CV" }]} />
        <label className="wv-filters__field"><span>Lowest score (%)</span><Input type="number" min={0} max={100} {...typed("min_score")} /></label>
        <label className="wv-filters__field"><span>Trait</span><Dropdown value={draft.skill} onChange={(skill) => set({ skill })} options={[{ value: "", label: "Any trait" }, ...(skills ?? []).filter((s) => s.is_active !== false).map((s) => ({ value: s._id, label: s.skill_name }))]} /></label>
        <label className="wv-filters__field"><span>Lowest in that trait (%)</span><Input type="number" min={0} max={100} disabled={!draft.skill} {...typed("min_skill")} /></label>
        <label className="wv-filters__field"><span>Location</span><Input placeholder="Lagos" {...typed("location")} /></label>
        <label className="wv-filters__field"><span>Years of experience, at least</span><Input type="number" min={0} max={60} {...typed("min_experience")} /></label>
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
          <EmptyState figure={filtered ? "searching" : "empty"} title={filtered ? "No candidates match." : "No candidates yet."} action={filtered && <Button variant="outline" onClick={clear}>Clear filters</Button>}>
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
                <TraitScores skills={u.skills} first={draft.skill} />
                <div className="mt-auto flex gap-2">
                  <Button variant="outline" className="flex-1" onClick={() => setRecord({ of: u, start: "analysis" })}>View record</Button>
                  {u.cv?.filename && <Button variant="outline" onClick={() => setRecord({ of: u, start: "cv" })}>Open CV</Button>}
                </div>
              </article>
            ))}
          </div>
        )}
      {!!rows.length && <PageControls page={page} totalPages={data?.meta.totalPages ?? 1} total={total} limit={limit} noun="candidates" onPage={setPage} onLimit={(n) => { setLimit(n); setPage(1); }} />}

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
