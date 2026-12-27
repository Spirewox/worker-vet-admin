import { useEffect, useState } from "react";
import { Loader } from "../brand/Loader";
import { isSafeCvLink } from "../../lib/cvFile";

/** The frame's own page. It may show text and the pictures inside the file, and load nothing else. */
const page = (body: string) => `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'">
<style>
  body { margin: 0; padding: 40px clamp(20px, 7%, 64px); background: #fff; color: #070f1f; font: 15px/1.55 "Segoe UI", system-ui, -apple-system, Arial, sans-serif; overflow-wrap: anywhere; }
  h1, h2, h3, h4 { line-height: 1.25; margin: 1.3em 0 .4em; } h1 { font-size: 24px; } h2 { font-size: 19px; } h3, h4 { font-size: 16px; }
  body > :first-child { margin-top: 0; } p { margin: 0 0 .6em; } ul, ol { margin: 0 0 .8em; padding-left: 1.5em; }
  table { border-collapse: collapse; width: 100%; margin: 0 0 1em; } td, th { padding: 6px 8px; vertical-align: top; text-align: left; border: 1px solid #dfe5f0; }
  img { max-width: 100%; height: auto; } a { color: #0057d9; }
</style></head><body>${body}</body></html>`;

/** Links open in a new tab, and only web and email ones are kept. DOMParser never runs what it reads. */
const withSafeLinks = (html: string) => {
  const doc = new DOMParser().parseFromString(html, "text/html");
  doc.querySelectorAll("a").forEach((a) => {
    if (!isSafeCvLink(a.getAttribute("href"))) return a.removeAttribute("href");
    a.target = "_blank";
    a.rel = "noopener noreferrer";
  });
  return doc.body.innerHTML;
};

/**
 * A Word CV as a readable page: its words, headings, lists, tables and pictures, not Word's exact layout.
 * Anyone can upload a CV, so it is drawn in a sandboxed frame: no scripts, and no reach into this app.
 */
export const WordCv = ({ url, name, onFail }: { url: string; name: string; onFail: () => void }) => {
  const [html, setHtml] = useState<string | null>(null);

  useEffect(() => {
    const stop = new AbortController();
    setHtml(null);
    (async () => {
      try {
        const [{ default: mammoth }, res] = await Promise.all([import("mammoth"), fetch(url, { signal: stop.signal })]);
        if (!res.ok) throw new Error(`CV answered ${res.status}`);
        const { value } = await mammoth.convertToHtml({ arrayBuffer: await res.arrayBuffer() });
        if (!value.trim()) throw new Error("The CV has nothing to show");
        if (!stop.signal.aborted) setHtml(page(withSafeLinks(value)));
      } catch { if (!stop.signal.aborted) onFail(); }
    })();
    return () => stop.abort();
  }, [url, onFail]);

  if (!html) return <Loader label="Opening the CV" />;
  return (
    <iframe title={`${name}'s CV`} srcDoc={html} sandbox="allow-popups allow-popups-to-escape-sandbox" referrerPolicy="no-referrer"
      className="block w-full h-full min-h-96 border-0 bg-card shadow-resting" />
  );
};
