// Shows a lesson written in the course editor. A lesson is stored as the
// editor's JSON, not as HTML, so nothing in it can run as code: each piece is
// drawn here by name, and anything unknown is left out.
import * as React from "react";
import { Icon } from "./icons";

export interface RichNode {
  type: string;
  text?: string;
  attrs?: Record<string, unknown>;
  marks?: { type: string; attrs?: Record<string, unknown> }[];
  content?: RichNode[];
}

/** An address that is safe to link to, or nothing. */
export const safeUrl = (value: unknown, images = false): string | undefined => {
  if (typeof value !== "string") return undefined;
  const url = value.trim();
  if (images && /^data:image\/(png|jpe?g|webp|gif);base64,/i.test(url)) return url;
  try {
    const { protocol } = new URL(url);
    return protocol === "https:" || protocol === "http:" || (!images && protocol === "mailto:") ? url : undefined;
  } catch {
    return undefined;
  }
};

/** How a video address is played: in its own player, as a file, or not at all. */
export const videoSource = (value: unknown): { kind: "embed" | "file"; src: string } | undefined => {
  const url = safeUrl(value);
  if (!url) return undefined;
  const { hostname, pathname, searchParams } = new URL(url);
  const host = hostname.replace(/^(www|m)\./, "");
  const id =
    host === "youtu.be" ? pathname.slice(1)
    : host === "youtube.com" || host === "youtube-nocookie.com" ? searchParams.get("v") ?? pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)/)?.[1]
    : undefined;
  if (id && /^[\w-]{6,20}$/.test(id)) return { kind: "embed", src: `https://www.youtube-nocookie.com/embed/${id}` };
  const vimeo = /(^|\.)vimeo\.com$/.test(host) ? pathname.match(/(\d{6,})/)?.[1] : undefined;
  if (vimeo) return { kind: "embed", src: `https://player.vimeo.com/video/${vimeo}` };
  return /\.(mp4|webm|mov|m4v)$/i.test(pathname) ? { kind: "file", src: url } : undefined;
};

export const VideoFrame = ({ url, title = "Video", onEnded }: { url: unknown; title?: string; onEnded?: () => void }) => {
  const video = videoSource(url);
  if (!video) {
    const link = safeUrl(url);
    return link ? <p><a href={link} target="_blank" rel="noopener noreferrer">Open the video</a></p> : null;
  }
  return video.kind === "embed"
    ? <iframe className="wv-video" src={video.src} title={title} loading="lazy" allow="fullscreen; picture-in-picture; encrypted-media" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
    : <video className="wv-video" src={video.src} controls preload="metadata" onEnded={onEnded} aria-label={title} />;
};

export const CALLOUTS = { note: "Remember", scenario: "At work", warning: "Take care" } as const;
export type CalloutKind = keyof typeof CALLOUTS;
export const calloutIcon: Record<CalloutKind, string> = { note: "document", scenario: "jobs", warning: "alert" };
const kindOf = (v: unknown): CalloutKind => (typeof v === "string" && v in CALLOUTS ? (v as CalloutKind) : "note");

const marked = (node: RichNode): React.ReactNode =>
  (node.marks ?? []).reduce<React.ReactNode>((inner, mark) => {
    switch (mark.type) {
      case "bold": return <strong>{inner}</strong>;
      case "italic": return <em>{inner}</em>;
      case "underline": return <u>{inner}</u>;
      case "strike": return <s>{inner}</s>;
      case "code": return <code>{inner}</code>;
      case "link": {
        const href = safeUrl(mark.attrs?.href);
        return href ? <a href={href} target="_blank" rel="noopener noreferrer">{inner}</a> : inner;
      }
      default: return inner;
    }
  }, node.text ?? "");

const draw = (node: RichNode, key: number): React.ReactNode => {
  const inside = () => node.content?.map(draw);
  switch (node.type) {
    case "text": return <React.Fragment key={key}>{marked(node)}</React.Fragment>;
    case "paragraph": return <p key={key}>{inside()}</p>;
    case "heading": return node.attrs?.level === 3 ? <h4 key={key}>{inside()}</h4> : <h3 key={key}>{inside()}</h3>;
    case "bulletList": return <ul key={key}>{inside()}</ul>;
    case "orderedList": return <ol key={key} start={Number(node.attrs?.start) || 1}>{inside()}</ol>;
    case "listItem": return <li key={key}>{inside()}</li>;
    case "blockquote": return <blockquote key={key}>{inside()}</blockquote>;
    case "horizontalRule": return <hr key={key} />;
    case "hardBreak": return <br key={key} />;
    case "image": {
      const src = safeUrl(node.attrs?.src, true);
      const caption = typeof node.attrs?.title === "string" ? node.attrs.title : "";
      return src ? (
        <figure key={key}>
          <img src={src} alt={typeof node.attrs?.alt === "string" ? node.attrs.alt : ""} loading="lazy" />
          {caption && <figcaption>{caption}</figcaption>}
        </figure>
      ) : null;
    }
    case "video": return <VideoFrame key={key} url={node.attrs?.src} />;
    case "callout": {
      const kind = kindOf(node.attrs?.kind);
      return (
        <aside key={key} className="wv-callout" data-kind={kind}>
          <p className="wv-callout__label"><Icon name={calloutIcon[kind]} className="w-4 h-4" />{CALLOUTS[kind]}</p>
          {inside()}
        </aside>
      );
    }
    default: return node.content ? <React.Fragment key={key}>{inside()}</React.Fragment> : null;
  }
};

const hasSomething = (node: RichNode): boolean =>
  !!node.text?.trim() || ["image", "video"].includes(node.type) || !!node.content?.some(hasSomething);
/** Whether a lesson has anything in it to read or look at. */
export const isWritten = (doc?: RichNode | null): doc is RichNode => !!doc && hasSomething(doc);

export const RichContent = ({ doc, className = "" }: { doc: RichNode; className?: string }) => (
  <div className={`wv-prose ${className}`}>{doc.content?.map(draw)}</div>
);
