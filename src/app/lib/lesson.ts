import type { RichNode } from "../components/brand/RichContent";
import type { CourseDraft } from "../interface/ai.interface";

const text = (value: string): RichNode[] => (value.trim() ? [{ type: "text", text: value.trim() }] : []);
const paragraph = (value: string): RichNode => ({ type: "paragraph", content: text(value) });

/** Turns drafted blocks into a lesson the editor can open. */
export const lessonFromBlocks = (blocks: CourseDraft["modules"][number]["blocks"]): RichNode => ({
  type: "doc",
  content: blocks.flatMap((b): RichNode[] => {
    if (b.kind === "list") {
      const items = b.items.filter((i) => i.trim());
      return items.length ? [{ type: "bulletList", content: items.map((i) => ({ type: "listItem", content: [paragraph(i)] })) }] : [];
    }
    if (!b.text.trim()) return [];
    if (b.kind === "heading") return [{ type: "heading", attrs: { level: 2 }, content: text(b.text) }];
    if (b.kind === "paragraph") return [paragraph(b.text)];
    return [{ type: "callout", attrs: { kind: b.kind }, content: [paragraph(b.text)] }];
  }),
});

const wordsIn = (node?: RichNode): number =>
  !node ? 0 : (node.text?.split(/\s+/).filter(Boolean).length ?? 0) + (node.content ?? []).reduce((n, c) => n + wordsIn(c), 0);

/** How long a lesson takes to read, at an unhurried 180 words a minute. */
export const readingMinutes = (doc?: RichNode) => Math.max(1, Math.round(wordsIn(doc) / 180));
