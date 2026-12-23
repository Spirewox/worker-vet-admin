import { useConfirm } from "../brand/Confirm";
import { useId, useState } from "react";
import { toast } from "react-toastify";
import { ArrowLeft, Assist, Eye, Icon, Pencil, Plus, Trash2 } from "../brand/icons";
import { Loader } from "../brand/Loader";
import { RichContent, VideoFrame, isWritten, safeUrl, videoSource } from "../brand/RichContent";
import { FilterChips } from "../brand/FilterPanel";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Dropdown } from "../brand/Dropdown";
import { Textarea } from "../ui/textarea";
import type { CourseDraft, CourseDraftInput, ServerCourseDraft } from "../../interface/ai.interface";
import type { Skill } from "../../interface/settings.interface";
import type { ResourceType, TrainingCourse, TrainingQuizQuestion, TrainingResourceItem, TrainingVideoModule } from "../../hooks/useTraining";
import { axiosPost } from "../../lib/api";
import { lessonFromBlocks, readingMinutes } from "../../lib/lesson";
import { LessonEditor } from "./LessonEditor";
import { isOn } from "../../lib/features";

/** A module on this screen has a key of its own, so its editor survives a move. */
type Keyed<T> = T & { key: string };
let made = 0;
const keyed = <T extends object>(x: T): Keyed<T> => ({ ...x, key: `k${++made}` });

export const emptyModule = (): TrainingVideoModule => ({ title: "", description: "", durationLabel: "" });
const emptyQuestion = (): TrainingQuizQuestion => ({ question: "", options: ["", ""], answerIndex: 0 });
const blankModule = (m: TrainingVideoModule) => !m.title.trim() && !m.description.trim() && !m.videoUrl && !isWritten(m.content);
const blankQuestion = (q: TrainingQuizQuestion) => !q.question.trim() && q.options.every((o) => !o.trim());
const minutes = (m: TrainingVideoModule) => m.durationLabel.trim() || `${readingMinutes(m.content)} min`;
const skillId = (s?: string | Skill) => (typeof s === "string" ? s : s?._id) ?? "";

type Part = "details" | "resources" | "quiz" | `k${number}`;
interface Problem { part: Part; text: string }

const Field = ({ label, hint, children }: { label: string; hint?: string; children: (id: string, describedBy?: string) => React.ReactNode }) => {
  const id = useId();
  return (
    <div className="space-y-2 min-w-0">
      <label htmlFor={id} className="block font-semibold">{label}</label>
      {children(id, hint ? `${id}-hint` : undefined)}
      {hint && <p id={`${id}-hint`} className="text-sm text-muted-foreground">{hint}</p>}
    </div>
  );
};

export const CourseEditor = ({ course: first, traits, isNew, saving, onCancel, onSave }: {
  course: TrainingCourse; traits: Skill[]; isNew: boolean; saving: boolean; onCancel: () => void; onSave: (course: TrainingCourse) => void;
}) => {
  const [course, setCourse] = useState(first);
  const [modules, setModules] = useState(() => first.modules.map(keyed));
  const [part, setPart] = useState<Part>("details");
  const [preview, setPreview] = useState(false);
  const [changed, setChanged] = useState(false);
  const [tried, setTried] = useState(false);
  const confirm = useConfirm();

  const set = (patch: Partial<TrainingCourse>) => { setChanged(true); setCourse((c) => ({ ...c, ...patch })); };
  const editModules = (change: (list: Keyed<TrainingVideoModule>[]) => Keyed<TrainingVideoModule>[]) => { setChanged(true); setModules(change); };
  const setModule = (key: string, patch: Partial<TrainingVideoModule>) => editModules((list) => list.map((m) => (m.key === key ? { ...m, ...patch } : m)));
  const addModule = () => { const m = keyed(emptyModule()); editModules((list) => [...list, m]); setPart(m.key as Part); setPreview(false); };
  const move = (i: number, by: number) => editModules((list) => { const next = [...list]; [next[i], next[i + by]] = [next[i + by], next[i]]; return next; });
  const removeModule = async (m: Keyed<TrainingVideoModule>) => {
    if (!blankModule(m) && !(await confirm({ title: "Remove this module?", body: `${m.title || "The module"} goes, with its lesson.`, yes: "Remove it" }))) return;
    editModules((list) => list.filter((x) => x.key !== m.key));
    setPart("details");
  };
  const trait = traits.find((t) => t._id === skillId(course.skill));

  const check = (): Problem[] => {
    const found: Problem[] = [];
    if (!course.title.trim()) found.push({ part: "details", text: "Give the course a title." });
    if (!skillId(course.skill)) found.push({ part: "details", text: "Choose the trait this course is for." });
    const kept = modules.filter((m) => !blankModule(m));
    if (!kept.length) found.push({ part: "details", text: "Add a module with a lesson or a video." });
    for (const m of kept) {
      const n = modules.indexOf(m) + 1;
      if (!m.title.trim()) found.push({ part: m.key as Part, text: `Module ${n} needs a title.` });
      if (!isWritten(m.content) && !m.videoUrl) found.push({ part: m.key as Part, text: `Module ${n} needs a lesson or a video.` });
      if (m.videoUrl && !safeUrl(m.videoUrl)) found.push({ part: m.key as Part, text: `The video link in module ${n} is not a web address.` });
    }
    if (course.resources.some((r) => !r.label.trim() || !safeUrl(r.url))) found.push({ part: "resources", text: "Each resource needs a name and a full web address." });
    const quiz = course.quiz.filter((q) => !blankQuestion(q));
    if (!quiz.length) found.push({ part: "quiz", text: "Add a question. The course ends with a few." });
    if (quiz.some((q) => !q.question.trim() || q.options.some((o) => !o.trim()))) found.push({ part: "quiz", text: "Finish every question and each of its answers." });
    return found;
  };
  const save = () => {
    const found = check();
    setTried(true);
    if (found.length) { setPart(found[0].part); setPreview(false); return; }
    onSave({
      ...course,
      skill: skillId(course.skill),
      modules: modules.filter((m) => !blankModule(m)).map(({ key: _key, ...m }) => ({ ...m, durationLabel: minutes(m) })),
      quiz: course.quiz.filter((q) => !blankQuestion(q)),
    });
  };
  const leave = async () => { if (!changed || await confirm({ title: "Leave without saving?", body: "Your changes to this course will be lost.", yes: "Leave", no: "Keep editing" })) onCancel(); };

  // A draft adds to the course. It never writes over what is already there.
  // Spec 7 S5: the server sends each module's lesson in the editor's format; older answers only have blocks.
  const take = (draft: CourseDraft | ServerCourseDraft) => {
    const added = draft.modules.map((m) => keyed({ title: m.title, description: m.description, durationLabel: m.minutes > 0 ? `${m.minutes} min` : "", content: "content" in m && m.content ? (m.content as ReturnType<typeof lessonFromBlocks>) : lessonFromBlocks(m.blocks) }));
    editModules((list) => [...list.filter((m) => !blankModule(m)), ...added]);
    setCourse((c) => ({
      ...c,
      // A new course that holds a draft stays hidden until someone puts it on show.
      ...(isNew ? { is_active: false } : {}),
      title: c.title.trim() ? c.title : draft.title,
      description: c.description.trim() ? c.description : draft.description,
      quiz: [...c.quiz.filter((q) => !blankQuestion(q)), ...draft.quiz.map((q) => ({ question: q.question, options: q.options, answerIndex: q.answer_index }))],
    }));
    if (added[0]) setPart(added[0].key as Part);
    toast.success(draft.sample ? "Sample draft added. It was not written by AI." : "Draft added. Read it through before you put the course on show.");
  };

  // After a first try, the list keeps up with the edits.
  const problems = tried ? check() : [];
  const open = modules.find((m) => m.key === part);
  const step = (value: Part, label: string, note?: string) => (
    <button key={value} type="button" className="wv-step" aria-current={part === value || undefined} onClick={() => { setPart(value); setPreview(false); }}>
      <span className="line-clamp-2 min-w-0">{label}</span>
      {problems.some((p) => p.part === value) ? <span className="text-destructive text-sm">To fix</span> : note && <span className="text-muted-foreground text-sm shrink-0">{note}</span>}
    </button>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <button type="button" onClick={leave} className="flex items-center gap-2 font-semibold text-muted-foreground hover:text-foreground"><ArrowLeft className="w-4 h-4" /> Back to courses</button>
          <h1 className="font-display font-extrabold text-h2 tracking-display leading-display mt-3 break-words">{course.title.trim() || (isNew ? "New course." : "Untitled course.")}</h1>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setPreview((p) => !p)}>{preview ? <><Pencil className="w-4 h-4" /> Edit</> : <><Eye className="w-4 h-4" /> Preview</>}</Button>
          <Button onClick={save} disabled={saving}>{saving ? "Saving" : isNew ? "Create the course" : "Save the course"}</Button>
        </div>
      </div>

      {!!problems.length && (
        <div role="alert" className="rounded-card border-2 border-foreground bg-card p-5">
          <p className="font-semibold">Before this can be saved:</p>
          <ul className="list-disc pl-5 mt-2 space-y-1">{problems.map((p) => <li key={p.text}>{p.text}</li>)}</ul>
        </div>
      )}

      {preview ? <CoursePreview course={course} modules={modules.filter((m) => !blankModule(m))} trait={trait?.skill_name} /> : (
        <div className="grid gap-6 lg:grid-cols-[16rem_minmax(0,1fr)] items-start">
          <nav aria-label="Parts of the course" className="rounded-card bg-card shadow-resting p-3 lg:sticky lg:top-6 space-y-1">
            {step("details", "Details")}
            <p className="wv-label px-3 pt-4 pb-1">Modules</p>
            {modules.map((m, i) => step(m.key as Part, `${i + 1}. ${m.title.trim() || "Untitled"}`, blankModule(m) ? "Empty" : minutes(m)))}
            <button type="button" className="wv-step font-semibold text-primary" onClick={addModule}><span className="flex items-center gap-2"><Plus className="w-4 h-4" /> Add a module</span></button>
            <p className="wv-label px-3 pt-4 pb-1">At the end</p>
            {step("resources", "Resources", String(course.resources.length))}
            {step("quiz", "Questions", String(course.quiz.filter((q) => !blankQuestion(q)).length))}
          </nav>

          <div className="space-y-6 min-w-0">
            {part === "details" && (
              <>
                <section className="rounded-card bg-card shadow-resting p-6 space-y-5">
                  <h2 className="font-display font-extrabold text-h4 tracking-display">Details.</h2>
                  <div className="grid md:grid-cols-2 gap-5">
                    <Field label="Course title">{(id) => <Input id={id} value={course.title} onChange={(e) => set({ title: e.target.value })} />}</Field>
                    <Field label="Trait" hint="Candidates who miss this trait are offered the course.">
                      {(id, by) => (
                        <Dropdown id={id} aria-describedby={by} placeholder="Choose a trait" value={skillId(course.skill)} onChange={(skill) => set({ skill })}
                          options={traits.map((t) => ({ value: t._id, label: t.skill_name }))} />
                      )}
                    </Field>
                  </div>
                  <Field label="Description">{(id) => <Textarea id={id} value={course.description} onChange={(e) => set({ description: e.target.value })} />}</Field>
                  <div className={`grid ${isOn("payments") ? "grid-cols-2" : "grid-cols-1"} gap-5 max-w-md`}>
                    {isOn("payments") && <Field label="Price (₦)">{(id) => <Input id={id} type="number" min={0} value={course.price ?? 0} onChange={(e) => set({ price: Math.max(0, Number(e.target.value)) })} />}</Field>}
                    <Field label="Pass mark (%)">{(id) => <Input id={id} type="number" min={1} max={100} value={Math.round((course.passMark ?? 0.67) * 100)} onChange={(e) => set({ passMark: Math.min(100, Math.max(1, Number(e.target.value))) / 100 })} />}</Field>
                  </div>
                </section>
                {isOn("aiCourseDraft") && <DraftPanel trait={trait?.skill_name} onDraft={take} />}
              </>
            )}

            {open && (
              <section className="space-y-5" key={open.key}>
                <div className="rounded-card bg-card shadow-resting p-6 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="font-display font-extrabold text-h4 tracking-display">Module {modules.indexOf(open) + 1}.</h2>
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline" disabled={modules[0] === open} onClick={() => move(modules.indexOf(open), -1)}>Move up</Button>
                      <Button size="sm" variant="outline" disabled={modules[modules.length - 1] === open} onClick={() => move(modules.indexOf(open), 1)}>Move down</Button>
                      <Button size="icon" variant="outline" className="size-9" aria-label={`Remove module ${modules.indexOf(open) + 1}`} title="Remove" onClick={() => removeModule(open)}><Trash2 className="w-4 h-4" /></Button>
                    </div>
                  </div>
                  <div className="grid md:grid-cols-[minmax(0,1fr)_10rem] gap-5">
                    <Field label="Module title">{(id) => <Input id={id} value={open.title} onChange={(e) => setModule(open.key, { title: e.target.value })} />}</Field>
                    <Field label="Length">{(id) => <Input id={id} value={open.durationLabel} placeholder={`${readingMinutes(open.content)} min`} onChange={(e) => setModule(open.key, { durationLabel: e.target.value })} />}</Field>
                  </div>
                  <Field label="What it covers, in one sentence">{(id) => <Input id={id} value={open.description} onChange={(e) => setModule(open.key, { description: e.target.value })} />}</Field>
                  <Field label="Opening video, if there is one" hint={open.videoUrl && !videoSource(open.videoUrl) ? "This link opens in a new tab. YouTube, Vimeo and .mp4 links play in the page." : "YouTube, Vimeo or a link that ends in .mp4"}>
                    {(id, by) => <Input id={id} aria-describedby={by} value={open.videoUrl ?? ""} onChange={(e) => setModule(open.key, { videoUrl: e.target.value.trim() })} />}
                  </Field>
                </div>
                <LessonEditor label={`Lesson for module ${modules.indexOf(open) + 1}`} value={open.content} onChange={(content) => setModule(open.key, { content })} />
              </section>
            )}

            {part === "resources" && <Resources list={course.resources} onChange={(resources) => set({ resources })} />}
            {part === "quiz" && <Quiz list={course.quiz} onChange={(quiz) => set({ quiz })} />}
          </div>
        </div>
      )}
    </div>
  );
};

// ---- AI draft ----

const DraftPanel = ({ trait, onDraft }: { trait?: string; onDraft: (draft: CourseDraft | ServerCourseDraft) => void }) => {
  const [notes, setNotes] = useState("");
  const [count, setCount] = useState("3");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const draft = async () => {
    if (!trait) return setError("Choose the trait first.");
    setBusy(true);
    setError("");
    try {
      const input: CourseDraftInput = { trait, notes: notes.trim(), modules: Number(count) };
      onDraft((await axiosPost("ai/course-draft", input, true)) as ServerCourseDraft);
    } catch (e) { setError(e instanceof Error ? e.message : "The draft was not written. Try again."); } finally { setBusy(false); }
  };
  return (
    <section className="rounded-card bg-card shadow-resting p-6 space-y-5">
      <div>
        <h2 className="font-display font-extrabold text-h4 tracking-display flex items-center gap-3"><Assist className="w-6 h-6 text-primary" /> Draft it with AI.</h2>
        <p className="text-foreground-secondary mt-2 max-w-prose">Writes modules, lessons and questions for {trait ? trait.toLowerCase() : "the trait you choose"}, and adds them to what is here. You check and change it before anyone sees it.</p>
      </div>
      {busy ? <Loader label="Drafting the course" hint="This can take a minute or two" /> : (
        <>
          <Field label="What should it cover?" hint="Who it is for, the situations to use, anything to leave out.">
            {(id, by) => <Textarea id={id} aria-describedby={by} value={notes} onChange={(e) => setNotes(e.target.value)} />}
          </Field>
          <FilterChips label="Modules" value={count} onChange={setCount} options={["2", "3", "4", "5"].map((v) => ({ value: v, label: v }))} />
          {error && <p role="alert" className="text-destructive">{error}</p>}
          <Button type="button" variant="outline" onClick={draft}>Draft the course</Button>
        </>
      )}
    </section>
  );
};

// ---- Resources ----

const KINDS: { value: ResourceType; label: string }[] = [
  { value: "pdf", label: "PDF" }, { value: "article", label: "Article" }, { value: "video", label: "Video" }, { value: "link", label: "Web page" },
];
const Resources = ({ list, onChange }: { list: TrainingResourceItem[]; onChange: (list: TrainingResourceItem[]) => void }) => {
  const edit = (i: number, patch: Partial<TrainingResourceItem>) => onChange(list.map((r, x) => (x === i ? { ...r, ...patch } : r)));
  return (
    <section className="rounded-card bg-card shadow-resting p-6 space-y-5">
      <div><h2 className="font-display font-extrabold text-h4 tracking-display">Resources.</h2><p className="text-foreground-secondary mt-2">Links to keep, listed beside the course.</p></div>
      {list.map((r, i) => (
        <div key={i} className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_9rem_auto] md:items-end border-t border-border pt-5">
          <Field label="Name">{(id) => <Input id={id} value={r.label} onChange={(e) => edit(i, { label: e.target.value })} />}</Field>
          <Field label="Web address">{(id) => <Input id={id} type="url" value={r.url} placeholder="https://" onChange={(e) => edit(i, { url: e.target.value })} />}</Field>
          <Field label="Kind">{(id) => <Dropdown id={id} value={r.type} onChange={(type) => edit(i, { type })} options={KINDS} />}</Field>
          <Button size="icon" variant="outline" className="size-9" aria-label={`Remove ${r.label || "this resource"}`} onClick={() => onChange(list.filter((_, x) => x !== i))}><Trash2 className="w-4 h-4" /></Button>
        </div>
      ))}
      <Button variant="outline" onClick={() => onChange([...list, { label: "", url: "", type: "pdf" }])}><Plus className="w-4 h-4" /> Add a resource</Button>
    </section>
  );
};

// ---- The questions at the end ----

const Quiz = ({ list, onChange }: { list: TrainingQuizQuestion[]; onChange: (list: TrainingQuizQuestion[]) => void }) => {
  const name = useId();
  const edit = (i: number, patch: Partial<TrainingQuizQuestion>) => onChange(list.map((q, x) => (x === i ? { ...q, ...patch } : q)));
  return (
    <section className="rounded-card bg-card shadow-resting p-6 space-y-6">
      <div><h2 className="font-display font-extrabold text-h4 tracking-display">Questions.</h2><p className="text-foreground-secondary mt-2">Candidates answer these after the last module. Mark the right answer of each.</p></div>
      {list.map((q, i) => (
        <fieldset key={i} className="border-t border-border pt-5 space-y-4">
          <div className="flex items-end gap-3">
            <div className="flex-1"><Field label={`Question ${i + 1}`}>{(id) => <Textarea id={id} rows={2} value={q.question} onChange={(e) => edit(i, { question: e.target.value })} />}</Field></div>
            <Button size="icon" variant="outline" className="size-9" aria-label={`Remove question ${i + 1}`} onClick={() => onChange(list.filter((_, x) => x !== i))}><Trash2 className="w-4 h-4" /></Button>
          </div>
          <div className="space-y-2">
            {q.options.map((o, n) => (
              <div key={n} className="flex items-center gap-3">
                <label className="flex items-center gap-2 w-28 shrink-0 min-h-11 cursor-pointer text-sm">
                  <input type="radio" className="accent-(--wv-action) w-4 h-4" name={`${name}-${i}`} checked={q.answerIndex === n} onChange={() => edit(i, { answerIndex: n })} />
                  {q.answerIndex === n ? "Right answer" : "Mark right"}
                </label>
                <Input aria-label={`Question ${i + 1}, answer ${n + 1}`} value={o} onChange={(e) => edit(i, { options: q.options.map((x, k) => (k === n ? e.target.value : x)) })} />
                {q.options.length > 2 && (
                  <Button size="icon" variant="ghost" className="size-9" aria-label={`Remove answer ${n + 1}`}
                    onClick={() => edit(i, { options: q.options.filter((_, k) => k !== n), answerIndex: q.answerIndex === n ? 0 : q.answerIndex - (q.answerIndex > n ? 1 : 0) })}><Icon name="failed" className="w-4 h-4" /></Button>
                )}
              </div>
            ))}
            {q.options.length < 5 && <Button size="sm" variant="ghost" onClick={() => edit(i, { options: [...q.options, ""] })}><Plus className="w-4 h-4" /> Add an answer</Button>}
          </div>
        </fieldset>
      ))}
      <Button variant="outline" onClick={() => onChange([...list, emptyQuestion()])}><Plus className="w-4 h-4" /> Add a question</Button>
    </section>
  );
};

// ---- Preview ----

const CoursePreview = ({ course, modules, trait }: { course: TrainingCourse; modules: Keyed<TrainingVideoModule>[]; trait?: string }) => (
  <div className="rounded-card bg-card shadow-resting p-6 sm:p-10 space-y-10">
    <header className="max-w-prose space-y-3">
      <p className="wv-label">{trait ?? "No trait chosen"}</p>
      <p className="font-display font-extrabold text-h2 tracking-display leading-display">{course.title || "Untitled course."}</p>
      <p className="text-lead text-foreground-secondary">{course.description}</p>
    </header>
    {!modules.length && <p className="text-foreground-secondary">Nothing to show yet. Add a module first.</p>}
    {modules.map((m, i) => (
      <section key={m.key} className="border-t-2 border-border pt-8 space-y-5">
        <div><p className="wv-label">Module {i + 1}, {minutes(m)}</p><h2 className="font-display font-extrabold text-h3 tracking-display mt-2">{m.title || "Untitled"}</h2></div>
        {m.videoUrl && <div className="max-w-(--wv-size-measure)"><VideoFrame url={m.videoUrl} title={m.title} /></div>}
        {isWritten(m.content) && <RichContent doc={m.content} />}
      </section>
    ))}
  </div>
);
