import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card";
import { Input } from "../ui/input";
import { Textarea } from "../ui/textarea";
import { Button } from "../ui/button";
import { Badge } from "../ui/badge";
import { NativeSelect } from "../ui/native-select";
import { Plus, Trash2, Video, FileText, ListChecks, ArrowLeft } from "../brand/icons";
import { FlatIcon, traitIcon } from "../brand/icons";
import { DataTable } from "../brand/DataTable";
import { EmptyState } from "../brand/EmptyState";
import { PageHead } from "../brand/PageHead";
import { ViewToggle, useViewMode } from "../brand/ViewToggle";
import { toast } from "react-toastify";
import { axiosDelete, axiosPatch, axiosPost } from "../../lib/api";
import { useTrainingCourses } from "../../hooks/useTraining";
import type {
  TrainingCourse, TrainingVideoModule, TrainingResourceItem, TrainingQuizQuestion, ResourceType,
} from "../../hooks/useTraining";
import { useDepartments } from "../../hooks/useSettings";
import type { Department } from "../../interface/settings.interface";
import { formatNaira } from "../../lib/format";

const emptyCourse = (): TrainingCourse => ({
  title: "", description: "", price: 500, passMark: 0.67, is_active: true,
  modules: [{ title: "", description: "", durationLabel: "", videoUrl: "" }],
  resources: [],
  quiz: [{ question: "", options: ["", ""], answerIndex: 0 }],
});

const deptName = (d?: string | Department) =>
  typeof d === "string" ? d : d?.department_name;
const deptId = (d?: string | Department) => (typeof d === "string" ? d : d?._id);

const TrainingModule = () => {
  const { data: courses, isLoading, refetch } = useTrainingCourses();
  const { data: departments } = useDepartments();
  const [editing, setEditing] = useState<TrainingCourse | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [view, setView] = useViewMode("training");

  const startNew = () => { setEditing(emptyCourse()); setIsNew(true); };
  const startEdit = (c: TrainingCourse) => { setEditing(JSON.parse(JSON.stringify(c))); setIsNew(false); };

  const save = async () => {
    if (!editing) return;
    if (!editing.title.trim()) return toast.error("Course title is required");
    try {
      setSaving(true);
      const payload = { ...editing, department: deptId(editing.department) };
      if (isNew) await axiosPost("training", payload, true);
      else await axiosPatch(`training/${editing._id}`, payload, true);
      toast.success(isNew ? "Course created" : "Course updated");
      setEditing(null);
      refetch();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to save course");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (c: TrainingCourse) => {
    if (!confirm(`Delete training course "${c.title}"?`)) return;
    try {
      await axiosDelete(`training/${c._id}`, true);
      toast.success("Course deleted");
      refetch();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to delete");
    }
  };

  const toggleActive = async (c: TrainingCourse) => {
    try {
      await axiosPatch(`training/${c._id}`, { is_active: !c.is_active }, true);
      refetch();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to update");
    }
  };

  if (editing) {
    return (
      <CourseEditor
        course={editing}
        departments={departments}
        isNew={isNew}
        saving={saving}
        onChange={setEditing}
        onCancel={() => setEditing(null)}
        onSave={save}
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHead icon="course" label="Records" title="Training."
        action={<Button onClick={startNew}><Plus className="w-4 h-4" /> New course</Button>}>
        The paid video courses candidates take before a retake.
      </PageHead>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-72 rounded-card bg-muted animate-pulse" />)}
        </div>
      ) : !courses?.length ? (
        <EmptyState figure="learning" title="No courses yet."
          action={<Button variant="outline" onClick={startNew}>Create a course</Button>}>
          A course appears in the training centre once it is on show.
        </EmptyState>
      ) : (
        <>
          <div className="wv-toolbar">
            <p className="text-foreground-secondary"><span className="font-semibold text-foreground">{courses.length}</span> course{courses.length === 1 ? "" : "s"}</p>
            <div className="wv-toolbar__end"><ViewToggle view={view} onChange={setView} /></div>
          </div>
          {view === "table" ? (
            <DataTable
              label="Courses"
              rows={courses}
              rowKey={(c) => c._id!}
              minWidth={860}
              columns={[
                { key: "course", head: "Course", cell: (c) => (
                  <div className="flex items-center gap-3">
                    <FlatIcon name={traitIcon(c.title)} className="w-10 h-10" />
                    <div>
                      <p className="font-semibold text-foreground">{c.title}</p>
                      <p className="text-sm text-muted-foreground">{contents(c)}</p>
                    </div>
                  </div>
                ) },
                { key: "price", head: "Price", num: true, cell: (c) => formatNaira(c.price) },
                { key: "enrolled", head: "Enrolled", num: true, cell: (c) => c.enrollments ?? 0 },
                { key: "completed", head: "Completed", num: true, cell: (c) => c.completions ?? 0 },
                { key: "standing", head: "Standing", cell: (c) => <CourseStanding c={c} /> },
                { key: "actions", head: "Actions", actions: true, cell: (c) => <CourseActions c={c} onEdit={startEdit} onToggle={toggleActive} onRemove={remove} /> },
              ]}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
              {courses.map((c) => (
                <article key={c._id} className="wv-course">
                  <div className="wv-plate wv-plate--bond-paper h-28 flex items-center justify-between px-6">
                    <p className="text-label tracking-label uppercase font-semibold text-foreground-secondary">{deptName(c.department) ?? "All departments"}</p>
                    <FlatIcon name={traitIcon(c.title)} className="w-16 h-16" />
                  </div>
                  <div className="wv-course__body">
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="wv-course__title">{c.title}</h3>
                      <CourseStanding c={c} />
                    </div>
                    <p className="text-sm text-foreground-secondary leading-relaxed line-clamp-2">{c.description}</p>
                    <p className="text-sm text-muted-foreground">{contents(c)}</p>
                    <dl className="grid grid-cols-3 gap-3 border-y border-border py-4">
                      {([["Price", formatNaira(c.price)], ["Enrolled", c.enrollments ?? 0], ["Completed", c.completions ?? 0]] as const).map(([k, v]) => (
                        <div key={k}>
                          <dt className="text-sm text-muted-foreground">{k}</dt>
                          <dd className="font-display font-extrabold text-h4 tracking-display tabular-nums mt-1">{v}</dd>
                        </div>
                      ))}
                    </dl>
                    <div className="mt-auto flex gap-2"><CourseActions c={c} onEdit={startEdit} onToggle={toggleActive} onRemove={remove} wide /></div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
};

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const contents = (c: TrainingCourse) => `${count(c.modules?.length ?? 0, "module", "modules")}, ${count(c.quiz?.length ?? 0, "quiz question", "quiz questions")}`;

const CourseStanding = ({ c }: { c: TrainingCourse }) => <Badge variant="outline">{c.is_active ? "On show" : "Hidden"}</Badge>;

const CourseActions = ({ c, onEdit, onToggle, onRemove, wide }: {
  c: TrainingCourse; onEdit: (c: TrainingCourse) => void; onToggle: (c: TrainingCourse) => void; onRemove: (c: TrainingCourse) => void; wide?: boolean;
}) => (
  <>
    <Button size={wide ? "default" : "sm"} variant="outline" className={wide ? "flex-1" : ""} onClick={() => onEdit(c)}>Edit</Button>
    <Button size={wide ? "default" : "sm"} variant="outline" onClick={() => onToggle(c)}>{c.is_active ? "Hide" : "Show"}</Button>
    <Button size="icon" variant="outline" className={wide ? "" : "size-9"} title="Delete" aria-label={`Delete ${c.title}`} onClick={() => onRemove(c)}><Trash2 className="w-4 h-4" /></Button>
  </>
);

export default TrainingModule;

// ---- Editor ----

const RESOURCE_TYPES: ResourceType[] = ["pdf", "article", "video", "link"];

const CourseEditor = ({
  course, departments, isNew, saving, onChange, onCancel, onSave,
}: {
  course: TrainingCourse;
  departments?: Department[];
  isNew: boolean;
  saving: boolean;
  onChange: (c: TrainingCourse) => void;
  onCancel: () => void;
  onSave: () => void;
}) => {
  const set = (patch: Partial<TrainingCourse>) => onChange({ ...course, ...patch });

  const setModule = (i: number, patch: Partial<TrainingVideoModule>) => {
    const modules = course.modules.map((m, idx) => (idx === i ? { ...m, ...patch } : m));
    set({ modules });
  };
  const addModule = () =>
    set({ modules: [...course.modules, { title: "", description: "", durationLabel: "", videoUrl: "" }] });
  const removeModule = (i: number) => set({ modules: course.modules.filter((_, idx) => idx !== i) });

  const setResource = (i: number, patch: Partial<TrainingResourceItem>) =>
    set({ resources: course.resources.map((r, idx) => (idx === i ? { ...r, ...patch } : r)) });
  const addResource = () =>
    set({ resources: [...course.resources, { label: "", url: "", type: "pdf" }] });
  const removeResource = (i: number) => set({ resources: course.resources.filter((_, idx) => idx !== i) });

  const setQuestion = (i: number, patch: Partial<TrainingQuizQuestion>) =>
    set({ quiz: course.quiz.map((q, idx) => (idx === i ? { ...q, ...patch } : q)) });
  const addQuestion = () =>
    set({ quiz: [...course.quiz, { question: "", options: ["", ""], answerIndex: 0 }] });
  const removeQuestion = (i: number) => set({ quiz: course.quiz.filter((_, idx) => idx !== i) });

  return (
    <div className="space-y-6">
      <button onClick={onCancel} className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground">
        <ArrowLeft className="w-4 h-4" /> Back to courses
      </button>
      <h2 className="font-display font-extrabold text-h2 tracking-display leading-display text-foreground">
        {isNew ? "New training course" : "Edit course"}
      </h2>

      <Card>
        <CardHeader><CardTitle className="text-base">Details</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <Input placeholder="Course title" value={course.title} onChange={(e) => set({ title: e.target.value })} />
          <Textarea placeholder="Description" value={course.description} onChange={(e) => set({ description: e.target.value })} />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <NativeSelect
              value={typeof course.department === "string" ? course.department : course.department?._id ?? ""}
              onChange={(e) => set({ department: e.target.value })}
            >
              <option value="">No department</option>
              {departments?.map((d) => <option key={d._id} value={d._id}>{d.department_name}</option>)}
            </NativeSelect>
            <Input type="number" placeholder="Price (₦)" value={course.price ?? 0}
              onChange={(e) => set({ price: Number(e.target.value) })} />
            <Input type="number" step="0.01" min="0" max="1" placeholder="Pass mark (0-1)"
              value={course.passMark ?? 0.67} onChange={(e) => set({ passMark: Number(e.target.value) })} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2"><Video className="w-4 h-4" /> Video modules</CardTitle>
          <Button size="sm" variant="outline" onClick={addModule}><Plus className="w-3.5 h-3.5 mr-1.5" /> Add</Button>
        </CardHeader>
        <CardContent className="space-y-4">
          {course.modules.map((m, i) => (
            <div key={i} className="rounded-lg border border-border p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-muted-foreground">MODULE {i + 1}</span>
                <button onClick={() => removeModule(i)} className="text-muted-foreground hover:text-destructive"><Trash2 className="w-4 h-4" /></button>
              </div>
              <Input placeholder="Module title" value={m.title} onChange={(e) => setModule(i, { title: e.target.value })} />
              <Textarea placeholder="Module description" value={m.description} onChange={(e) => setModule(i, { description: e.target.value })} />
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                <Input placeholder="Video URL" className="md:col-span-2" value={m.videoUrl} onChange={(e) => setModule(i, { videoUrl: e.target.value })} />
                <Input placeholder="Duration e.g. 6 min" value={m.durationLabel} onChange={(e) => setModule(i, { durationLabel: e.target.value })} />
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2"><FileText className="w-4 h-4" /> Resources</CardTitle>
          <Button size="sm" variant="outline" onClick={addResource}><Plus className="w-3.5 h-3.5 mr-1.5" /> Add</Button>
        </CardHeader>
        <CardContent className="space-y-3">
          {!course.resources.length && <p className="text-sm text-muted-foreground">No resources.</p>}
          {course.resources.map((r, i) => (
            <div key={i} className="grid grid-cols-1 md:grid-cols-[1fr_1fr_auto_auto] gap-2 items-center">
              <Input placeholder="Label" value={r.label} onChange={(e) => setResource(i, { label: e.target.value })} />
              <Input placeholder="URL" value={r.url} onChange={(e) => setResource(i, { url: e.target.value })} />
              <NativeSelect value={r.type} onChange={(e) => setResource(i, { type: e.target.value as ResourceType })}>
                {RESOURCE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </NativeSelect>
              <button onClick={() => removeResource(i)} className="text-muted-foreground hover:text-destructive justify-self-center"><Trash2 className="w-4 h-4" /></button>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2"><ListChecks className="w-4 h-4" /> Quick assessment</CardTitle>
          <Button size="sm" variant="outline" onClick={addQuestion}><Plus className="w-3.5 h-3.5 mr-1.5" /> Add question</Button>
        </CardHeader>
        <CardContent className="space-y-4">
          {course.quiz.map((q, i) => (
            <div key={i} className="rounded-lg border border-border p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-muted-foreground">QUESTION {i + 1}</span>
                <button onClick={() => removeQuestion(i)} className="text-muted-foreground hover:text-destructive"><Trash2 className="w-4 h-4" /></button>
              </div>
              <Input placeholder="Question" value={q.question} onChange={(e) => setQuestion(i, { question: e.target.value })} />
              {q.options.map((opt, oi) => (
                <div key={oi} className="flex items-center gap-2">
                  <input type="radio" name={`answer-${i}`} checked={q.answerIndex === oi}
                    onChange={() => setQuestion(i, { answerIndex: oi })} />
                  <Input placeholder={`Option ${oi + 1}`} value={opt}
                    onChange={(e) => setQuestion(i, { options: q.options.map((o, idx) => (idx === oi ? e.target.value : o)) })} />
                  {q.options.length > 2 && (
                    <button onClick={() => setQuestion(i, { options: q.options.filter((_, idx) => idx !== oi), answerIndex: 0 })}
                      className="text-muted-foreground hover:text-destructive"><Trash2 className="w-4 h-4" /></button>
                  )}
                </div>
              ))}
              <Button size="sm" variant="ghost" onClick={() => setQuestion(i, { options: [...q.options, ""] })}>
                <Plus className="w-3.5 h-3.5 mr-1.5" /> Add option
              </Button>
            </div>
          ))}
        </CardContent>
      </Card>

      <div className="flex gap-2">
        <Button onClick={onSave} disabled={saving}>{saving ? "Saving..." : isNew ? "Create course" : "Save changes"}</Button>
        <Button variant="outline" onClick={onCancel}>Cancel</Button>
      </div>
    </div>
  );
};
