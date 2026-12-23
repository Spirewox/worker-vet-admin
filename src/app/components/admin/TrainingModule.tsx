import { useAdminPermissions } from "../../lib/adminLevel";
import { useConfirm } from "../brand/Confirm";
import { useState } from "react";
import { Button } from "../ui/button";
import { Badge } from "../ui/badge";
import { FlatIcon, Plus, Trash2, traitIcon } from "../brand/icons";
import { DataTable } from "../brand/DataTable";
import { EmptyState } from "../brand/EmptyState";
import { LoadingCards, LoadingTable } from "../brand/Loader";
import { PageHead } from "../brand/PageHead";
import { ViewToggle, useViewMode } from "../brand/ViewToggle";
import { toast } from "react-toastify";
import { axiosDelete, axiosPatch, axiosPost } from "../../lib/api";
import { useTrainingCourses } from "../../hooks/useTraining";
import type { TrainingCourse } from "../../hooks/useTraining";
import { useSkills } from "../../hooks/useSettings";
import type { Skill } from "../../interface/settings.interface";
import { formatNaira } from "../../lib/format";
import { isOn } from "../../lib/features";
import { CourseEditor, emptyModule } from "./CourseEditor";

const emptyCourse = (): TrainingCourse => ({
  title: "", description: "", price: 500, passMark: 0.67, is_active: true,
  modules: [emptyModule()],
  resources: [],
  quiz: [{ question: "", options: ["", ""], answerIndex: 0 }],
});

/** The trait a course is for, by name. The API may send the trait or only its id. */
const traitName = (c: TrainingCourse, traits: Skill[] = []) =>
  typeof c.skill === "object" ? c.skill.skill_name : traits.find((t) => t._id === c.skill)?.skill_name;

const TrainingModule = () => {
  const { canManageHiring } = useAdminPermissions();
  const { data: courses, isLoading, refetch } = useTrainingCourses();
  const { data: traits } = useSkills();
  const [editing, setEditing] = useState<TrainingCourse | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [view, setView] = useViewMode("training");

  const startNew = () => { setEditing(emptyCourse()); setIsNew(true); };
  const startEdit = (c: TrainingCourse) => { setEditing(JSON.parse(JSON.stringify(c))); setIsNew(false); };

  const save = async (course: TrainingCourse) => {
    try {
      setSaving(true);
      if (isNew) await axiosPost("training", course, true);
      else await axiosPatch(`training/${course._id}`, course, true);
      toast.success(`${isNew ? "Course created" : "Course updated"}${course.is_active ? "." : ". It is hidden until you show it."}`);
      setEditing(null);
      refetch();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "The course was not saved. Try again.");
    } finally {
      setSaving(false);
    }
  };

  const confirm = useConfirm();
  const remove = async (c: TrainingCourse) => {
    if (!(await confirm({ title: "Delete this course?", body: `${c.title} and its lessons are removed for good. To take it away from candidates for now, hide it instead.`, yes: "Delete the course" }))) return;
    try {
      await axiosDelete(`training/${c._id}`, true);
      toast.success("Course deleted.");
      refetch();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "The course was not deleted. Try again.");
    }
  };

  const toggleActive = async (c: TrainingCourse) => {
    try {
      await axiosPatch(`training/${c._id}`, { is_active: !c.is_active }, true);
      refetch();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "The course was not changed. Try again.");
    }
  };

  if (editing) {
    return (
      <CourseEditor course={editing} traits={traits ?? []} isNew={isNew} saving={saving} onCancel={() => setEditing(null)} onSave={save} />
    );
  }

  return (
    <div className="space-y-6">
      <PageHead icon="course" label="Records" title="Training."
        action={canManageHiring && <Button onClick={startNew}><Plus className="w-4 h-4" /> New course</Button>}>
        One course for each trait. A candidate who misses a trait is offered its course.
      </PageHead>

      {isLoading ? (
        view === "table" ? <LoadingTable label="Loading courses" /> : <LoadingCards label="Loading courses" />
      ) : !courses?.length ? (
        <EmptyState figure="learning" title="No courses yet."
          action={canManageHiring && <Button variant="outline" onClick={startNew}>Create a course</Button>}>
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
                    <FlatIcon name={traitIcon(traitName(c, traits) ?? c.title)} className="w-10 h-10" />
                    <div>
                      <p className="font-semibold text-foreground">{c.title}</p>
                      <p className="text-sm text-muted-foreground">{contents(c)}</p>
                    </div>
                  </div>
                ) },
                { key: "trait", head: "Trait", cell: (c) => traitName(c, traits) ?? "—" },
                // While payments are off every course is free, so no price is shown.
                ...(isOn("payments") ? [{ key: "price", head: "Price", num: true, cell: (c: TrainingCourse) => formatNaira(c.price) }] : []),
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
                    <p className="text-label tracking-label uppercase font-semibold text-foreground-secondary">{traitName(c, traits) ?? "No trait"}</p>
                    <FlatIcon name={traitIcon(traitName(c, traits) ?? c.title)} className="w-16 h-16" />
                  </div>
                  <div className="wv-course__body">
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="wv-course__title">{c.title}</h3>
                      <CourseStanding c={c} />
                    </div>
                    <p className="text-sm text-foreground-secondary leading-relaxed line-clamp-2">{c.description}</p>
                    <p className="text-sm text-muted-foreground">{contents(c)}</p>
                    <dl className={`grid ${isOn("payments") ? "grid-cols-3" : "grid-cols-2"} gap-3 border-y border-border py-4`}>
                      {([...(isOn("payments") ? [["Price", formatNaira(c.price)]] : []), ["Enrolled", c.enrollments ?? 0], ["Completed", c.completions ?? 0]] as [string, string | number][]).map(([k, v]) => (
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
const contents = (c: TrainingCourse) => `${count(c.modules?.length ?? 0, "module", "modules")}, ${count(c.quiz?.length ?? 0, "question", "questions")}`;

const CourseStanding = ({ c }: { c: TrainingCourse }) => <Badge variant="outline">{c.is_active ? "On show" : "Hidden"}</Badge>;

const CourseActions = ({ c, onEdit, onToggle, onRemove, wide }: {
  c: TrainingCourse; onEdit: (c: TrainingCourse) => void; onToggle: (c: TrainingCourse) => void; onRemove: (c: TrainingCourse) => void; wide?: boolean;
}) => useAdminPermissions().canManageHiring && (
  <>
    <Button size={wide ? "default" : "sm"} variant="outline" className={wide ? "flex-1" : ""} onClick={() => onEdit(c)}>Edit</Button>
    <Button size={wide ? "default" : "sm"} variant="outline" onClick={() => onToggle(c)}>{c.is_active ? "Hide" : "Show"}</Button>
    <Button size="icon" variant="outline" className={wide ? "" : "size-9"} title="Delete" aria-label={`Delete ${c.title}`} onClick={() => onRemove(c)}><Trash2 className="w-4 h-4" /></Button>
  </>
);

export default TrainingModule;
