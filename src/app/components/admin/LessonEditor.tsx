import { useEffect, useId, useRef, useState } from "react";
import { EditorContent, Node, NodeViewContent, NodeViewWrapper, ReactNodeViewRenderer, mergeAttributes, useEditor, useEditorState, type Editor, type NodeViewProps } from "@tiptap/react";
import { StarterKit } from "@tiptap/starter-kit";
import { Selection } from "@tiptap/pm/state";
import { Heading } from "@tiptap/extension-heading";
import { Image as ImageNode } from "@tiptap/extension-image";
import { Placeholder } from "@tiptap/extensions";
import { toast } from "react-toastify";
import { Icon } from "../brand/icons";
import { LoaderMark } from "../brand/Loader";
import { CALLOUTS, VideoFrame, calloutIcon, safeUrl, videoSource, type CalloutKind, type RichNode } from "../brand/RichContent";
import { Dropdown } from "../brand/Dropdown";
import { Tip } from "../brand/Tip";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { axiosPost } from "../../lib/api";
import { isOn } from "../../lib/features";

const MOST_BYTES = 5 * 1024 * 1024;
const PICTURES = ["image/png", "image/jpeg", "image/webp", "image/gif"];

const uploadPicture = async (file: File): Promise<string> => {
  if (!PICTURES.includes(file.type)) throw new Error("Choose a PNG, JPEG, WebP or GIF picture.");
  if (file.size > MOST_BYTES) throw new Error("That picture is over 5 MB. Choose a smaller one.");
  const form = new FormData();
  form.append("file", file);
  const saved = await axiosPost("uploads/image", form, true);
  const url = safeUrl(saved?.secure_url ?? saved?.url ?? saved?.data?.secure_url, true);
  if (!url) throw new Error("The picture was not saved. Try again.");
  return url;
};

// ---- The lesson's own blocks ----

const CalloutView = ({ node, updateAttributes, editor }: NodeViewProps) => {
  const kind = (node.attrs.kind in CALLOUTS ? node.attrs.kind : "note") as CalloutKind;
  return (
    <NodeViewWrapper as="aside" className="wv-callout" data-kind={kind}>
      <div className="wv-callout__label" contentEditable={false}>
        <Icon name={calloutIcon[kind]} className="w-4 h-4" />
        <span>{CALLOUTS[kind]}</span>
        {editor.isEditable && (
          <span className="wv-lesson__kinds">
            {(Object.keys(CALLOUTS) as CalloutKind[]).filter((k) => k !== kind).map((k) => (
              <button key={k} type="button" onClick={() => updateAttributes({ kind: k })}>{CALLOUTS[k]}</button>
            ))}
          </span>
        )}
      </div>
      <NodeViewContent />
    </NodeViewWrapper>
  );
};
const Callout = Node.create({
  name: "callout",
  group: "block",
  content: "(paragraph | bulletList | orderedList)+",
  defining: true,
  addAttributes: () => ({ kind: { default: "note", parseHTML: (el) => el.getAttribute("data-kind"), renderHTML: (a) => ({ "data-kind": a.kind }) } }),
  parseHTML: () => [{ tag: "aside[data-kind]" }],
  renderHTML: ({ HTMLAttributes }) => ["aside", mergeAttributes(HTMLAttributes), 0],
  addNodeView: () => ReactNodeViewRenderer(CalloutView),
});

const VideoView = ({ node, selected, deleteNode }: NodeViewProps) => (
  <NodeViewWrapper className="wv-lesson__media" data-selected={selected || undefined} data-drag-handle="">
    <VideoFrame url={node.attrs.src} title="Video in the lesson" />
    <button type="button" className="wv-lesson__remove" onClick={deleteNode} aria-label="Remove the video"><Icon name="delete" className="w-4 h-4" /> Remove</button>
  </NodeViewWrapper>
);
const Video = Node.create({
  name: "video",
  group: "block",
  atom: true,
  draggable: true,
  addAttributes: () => ({ src: { default: null, parseHTML: (el) => el.getAttribute("data-video") } }),
  parseHTML: () => [{ tag: "div[data-video]" }],
  renderHTML: ({ node }) => ["div", { "data-video": node.attrs.src }],
  addNodeView: () => ReactNodeViewRenderer(VideoView),
});

const PictureView = ({ node, selected, updateAttributes, deleteNode }: NodeViewProps) => (
  <NodeViewWrapper as="figure" className="wv-lesson__media" data-selected={selected || undefined}>
    <img src={node.attrs.src} alt={node.attrs.alt ?? ""} data-drag-handle="" />
    <div className="wv-lesson__words" contentEditable={false}>
      <Input aria-label="What the picture shows, for people who cannot see it" placeholder="What the picture shows, for screen readers" value={node.attrs.alt ?? ""} onChange={(e) => updateAttributes({ alt: e.target.value })} />
      <Input aria-label="Caption" placeholder="Caption, if it needs one" value={node.attrs.title ?? ""} onChange={(e) => updateAttributes({ title: e.target.value })} />
    </div>
    <button type="button" className="wv-lesson__remove" onClick={deleteNode} aria-label="Remove the picture"><Icon name="delete" className="w-4 h-4" /> Remove</button>
  </NodeViewWrapper>
);
const Picture = ImageNode.extend({ draggable: true, addNodeView: () => ReactNodeViewRenderer(PictureView) }).configure({ allowBase64: true });

// Two levels, drawn one step down: the page already has its own title.
const LessonHeading = Heading.extend({
  parseHTML: () => [{ tag: "h1", attrs: { level: 2 } }, { tag: "h2", attrs: { level: 2 } }, { tag: "h3", attrs: { level: 2 } }, { tag: "h4", attrs: { level: 3 } }],
  renderHTML: ({ node, HTMLAttributes }) => [node.attrs.level === 3 ? "h4" : "h3", HTMLAttributes, 0],
}).configure({ levels: [2, 3] });

const EMPTY: RichNode = { type: "doc", content: [{ type: "paragraph" }] };

/** Adds a block below the one the cursor is in, or in its place when that is an empty line.
 *  A sentence is never cut in two. The cursor goes into the block, or below it if it holds no text. */
const addBlock = (editor: Editor, block: { type: string; attrs?: object; content?: RichNode[] }) =>
  editor.chain().focus().command(({ tr }) => {
    const { $from, to } = tr.selection;
    const node = editor.schema.nodeFromJSON(block);
    const blank = $from.depth === 1 && $from.parent.isTextblock && !$from.parent.content.size;
    const start = blank ? $from.before(1) : $from.depth ? $from.after(1) : to;
    if (blank) tr.replaceWith(start, $from.after(1), node); else tr.insert(start, node);
    const next = start + (node.isAtom ? node.nodeSize : 1);
    tr.setSelection(Selection.near(tr.doc.resolve(Math.min(next, tr.doc.content.size)), 1)).scrollIntoView();
    return true;
  }).run();

// ---- The editor ----

/** Writes a lesson the way it will be read. What you see here is what the candidate sees. */
export const LessonEditor = ({ value, onChange, label }: { value?: RichNode; onChange: (doc: RichNode) => void; label: string }) => {
  const [asking, setAsking] = useState<"link" | "image" | "video" | null>(null);
  const [uploading, setUploading] = useState(0);
  const latest = useRef(onChange);
  useEffect(() => { latest.current = onChange; });
  const holder = useRef<Editor | null>(null);

  const addPictures = async (files: File[], at?: number) => {
    for (const file of files) {
      setUploading((n) => n + 1);
      try {
        const src = await uploadPicture(file);
        const editor = holder.current;
        if (!editor || editor.isDestroyed) return;
        const node = { type: "image", attrs: { src, alt: "" } };
        if (at == null) addBlock(editor, node);
        else editor.chain().focus().insertContentAt(Math.min(at, editor.state.doc.content.size), node).run();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "The picture was not saved. Try again.");
      } finally { setUploading((n) => n - 1); }
    }
  };
  const pictures = useRef(addPictures);
  useEffect(() => { pictures.current = addPictures; });

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: false, codeBlock: false, link: { openOnClick: false, defaultProtocol: "https", isAllowedUri: (url) => !!safeUrl(url) || !!safeUrl(`https://${url}`) } }),
      LessonHeading, Picture, Video, Callout,
      Placeholder.configure({ placeholder: isOn("imageUpload") ? "Write the lesson here. Paste or drop a picture anywhere." : "Write the lesson here." }),
    ],
    content: value ?? EMPTY,
    onUpdate: ({ editor: e }) => latest.current(e.getJSON() as RichNode),
    editorProps: {
      attributes: { class: "wv-prose wv-lesson__page", role: "textbox", "aria-multiline": "true", "aria-label": label },
      handlePaste: (_view, event) => {
        const files = [...(event.clipboardData?.files ?? [])].filter((f) => f.type.startsWith("image/"));
        if (!files.length || !isOn("imageUpload")) return false;
        void pictures.current(files);
        return true;
      },
      handleDrop: (view, event, _slice, moved) => {
        const files = [...(event.dataTransfer?.files ?? [])].filter((f) => f.type.startsWith("image/"));
        if (moved || !files.length || !isOn("imageUpload")) return false;
        event.preventDefault();
        void pictures.current(files, view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos);
        return true;
      },
    },
  });
  useEffect(() => { holder.current = editor; }, [editor]);

  if (!editor) return null;
  return (
    <div className="wv-lesson">
      <Toolbar editor={editor} asking={asking} onAsk={setAsking} />
      {asking && <Ask key={asking} what={asking} editor={editor} onFiles={(files) => void addPictures(files)} onDone={() => setAsking(null)} />}
      {uploading > 0 && <p role="status" className="wv-lesson__status"><LoaderMark className="w-4 h-4" /> Adding the picture</p>}
      <EditorContent editor={editor} />
    </div>
  );
};

// Editor marks, drawn on the brand's 24 px grid with its 2 px round stroke.
const MARKS: Record<string, string> = {
  undo: '<path d="M8 5L4 9l4 4"/><path d="M4 9h9.500a5.500 5.500 0 0 1 0 11H9"/>',
  redo: '<path d="M16 5l4 4-4 4"/><path d="M20 9h-9.500a5.500 5.500 0 0 0 0 11H15"/>',
  bullets: '<path d="M10 6h10M10 12h10M10 18h10"/><path d="M5 6h.01M5 12h.01M5 18h.01"/>',
  numbers: '<path d="M11 6h9M11 12h9M11 18h9"/><path d="M4 5l1.500-1V9M4 15.500c.5-1.500 3-1.200 3 .3 0 1.200-3 2-3 3.700h3"/>',
  quote: '<path d="M5 5v14"/><path d="M10 8h10M10 12h10M10 16h6"/>',
  rule: '<path d="M3 12h18"/><path d="M8 6h8M8 18h8"/>',
};
const Mark = ({ name }: { name: string }) => (
  <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: MARKS[name] }} />
);

const Toolbar = ({ editor, asking, onAsk }: { editor: Editor; asking: string | null; onAsk: (what: "link" | "image" | "video" | null) => void }) => {
  const on = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      style: e.isActive("heading", { level: 2 }) ? "2" : e.isActive("heading", { level: 3 }) ? "3" : "0",
      bold: e.isActive("bold"), italic: e.isActive("italic"), underline: e.isActive("underline"), link: e.isActive("link"),
      bullets: e.isActive("bulletList"), numbers: e.isActive("orderedList"), quote: e.isActive("blockquote"),
      undo: e.can().undo(), redo: e.can().redo(),
    }),
  });
  const run = () => editor.chain().focus();
  const tool = (label: string, body: React.ReactNode, act: () => void, pressed?: boolean, off?: boolean) => (
    <Tip key={label} text={label}><button type="button" className="wv-tool" aria-label={label} aria-pressed={pressed} disabled={off} onMouseDown={(e) => e.preventDefault()} onClick={act}>{body}</button></Tip>
  );
  const add = (label: string, icon: string, act: () => void, open?: boolean) => (
    <button key={label} type="button" className="wv-tool wv-tool--named" aria-expanded={open} onMouseDown={(e) => e.preventDefault()} onClick={act}><Icon name={icon} filled={false} className="w-5 h-5" /> {label}</button>
  );
  const callout = (kind: CalloutKind) => addBlock(editor, { type: "callout", attrs: { kind }, content: [{ type: "paragraph" }] });
  return (
    <div className="wv-lesson__bar" role="toolbar" aria-label="Lesson tools">
      <div>
        <Dropdown size="small" className="w-40!" label="Text style" value={on.style} onClosed={() => editor.commands.focus()}
          onChange={(style) => { const level = Number(style); if (level) run().setHeading({ level: level as 2 | 3 }).run(); else run().setParagraph().run(); }}
          options={[{ value: "0", label: "Text" }, { value: "2", label: "Heading" }, { value: "3", label: "Small heading" }]} />
        {tool("Bold", <b>B</b>, () => run().toggleBold().run(), on.bold)}
        {tool("Italic", <i>I</i>, () => run().toggleItalic().run(), on.italic)}
        {tool("Underline", <u>U</u>, () => run().toggleUnderline().run(), on.underline)}
        {tool("Link", <Icon name="link" filled={false} className="w-5 h-5" />, () => onAsk(asking === "link" ? null : "link"), on.link)}
        {tool("Bullet list", <Mark name="bullets" />, () => run().toggleBulletList().run(), on.bullets)}
        {tool("Numbered list", <Mark name="numbers" />, () => run().toggleOrderedList().run(), on.numbers)}
        {tool("Quote", <Mark name="quote" />, () => run().toggleBlockquote().run(), on.quote)}
        {tool("Undo", <Mark name="undo" />, () => run().undo().run(), undefined, !on.undo)}
        {tool("Redo", <Mark name="redo" />, () => run().redo().run(), undefined, !on.redo)}
      </div>
      <div aria-label="Add to the lesson" role="group">
        <span className="wv-label">Add</span>
        {add("Picture", "image", () => onAsk(asking === "image" ? null : "image"), asking === "image")}
        {add("Video", "play", () => onAsk(asking === "video" ? null : "video"), asking === "video")}
        {add("At work", calloutIcon.scenario, () => callout("scenario"))}
        {add("Remember", calloutIcon.note, () => callout("note"))}
        {add("Take care", calloutIcon.warning, () => callout("warning"))}
        {tool("Dividing rule", <Mark name="rule" />, () => addBlock(editor, { type: "horizontalRule" }))}
      </div>
    </div>
  );
};

/** One question under the tools: which address, or which file. */
const Ask = ({ what, editor, onFiles, onDone }: { what: "link" | "image" | "video"; editor: Editor; onFiles: (files: File[]) => void; onDone: () => void }) => {
  const [url, setUrl] = useState(what === "link" ? String(editor.getAttributes("link").href ?? "") : "");
  const [wrong, setWrong] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const id = useId();
  const use = () => {
    const typed = url.trim();
    const full = /^[a-z][a-z\d+.-]*:/i.test(typed) ? typed : `https://${typed}`;
    if (what === "link") {
      const href = safeUrl(full);
      if (!typed || !href) return setWrong("That is not a web address. It should look like https://example.com");
      const chain = editor.chain().focus();
      if (editor.state.selection.empty && !editor.isActive("link")) chain.insertContent({ type: "text", text: typed, marks: [{ type: "link", attrs: { href } }] }).run();
      else chain.extendMarkRange("link").setLink({ href }).run();
    } else if (what === "image") {
      const src = safeUrl(full);
      if (!typed || !src || src.startsWith("mailto:")) return setWrong("That is not a picture's web address.");
      addBlock(editor, { type: "image", attrs: { src, alt: "" } });
    } else {
      if (!typed || !videoSource(full)) return setWrong("Use a YouTube or Vimeo link, or a link that ends in .mp4 or .webm");
      addBlock(editor, { type: "video", attrs: { src: full } });
    }
    onDone();
  };
  return (
    <div className="wv-lesson__ask">
      {what === "image" && isOn("imageUpload") && (
        <>
          <Button type="button" variant="outline" onClick={() => file.current?.click()}><Icon name="upload" className="w-4 h-4" /> Upload a picture</Button>
          <input ref={file} type="file" accept={PICTURES.join(",")} multiple hidden onChange={(e) => { onFiles([...(e.target.files ?? [])]); onDone(); }} />
          <span className="text-muted-foreground">or</span>
        </>
      )}
      <div className="flex-1 min-w-56">
        <label htmlFor={id} className="sr-only">{what === "link" ? "Web address" : what === "image" ? "Picture address" : "Video address"}</label>
        <Input id={id} autoFocus value={url} aria-invalid={!!wrong} aria-describedby={wrong ? `${id}-wrong` : undefined}
          placeholder={what === "link" ? "Paste a web address" : what === "image" ? "Paste a picture's web address" : "Paste a YouTube, Vimeo or .mp4 link"}
          onChange={(e) => { setUrl(e.target.value); setWrong(""); }}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); use(); } if (e.key === "Escape") onDone(); }} />
      </div>
      <Button type="button" variant="outline" onClick={use}>{what === "link" ? "Set the link" : "Add it"}</Button>
      {what === "link" && editor.isActive("link") && <Button type="button" variant="ghost" onClick={() => { editor.chain().focus().extendMarkRange("link").unsetLink().run(); onDone(); }}>Remove the link</Button>}
      <Button type="button" variant="ghost" onClick={onDone}>Cancel</Button>
      {wrong && <p id={`${id}-wrong`} role="alert" className="basis-full text-destructive text-sm">{wrong}</p>}
    </div>
  );
};
