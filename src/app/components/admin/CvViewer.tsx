import { useCallback, useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import { Download, FileText } from "../brand/icons";
import { Loader } from "../brand/Loader";
import { Button } from "../ui/button";
import { cvKind } from "../../lib/cvFile";
import { WordCv } from "./WordCv";

export interface CvFile { filename: string; url: string }

/** A CV address that is safe to open: the web, or this app's own files. */
export const cvUrl = (value?: string) => {
  if (!value || value === "#") return undefined;
  try {
    const url = new URL(value, window.location.origin);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : undefined;
  } catch { return undefined; }
};

const ZOOMS = [1, 1.25, 1.5, 2];
const MOST_PAGES = 20;

/** The CV, open in the page. PDF and Word files are shown here; any other file is offered to download. */
export const CvViewer = ({ cv, name }: { cv?: CvFile | null; name: string }) => {
  const url = cvUrl(cv?.url);
  const kind = url ? cvKind(url, cv?.filename) : undefined;
  const pdf = kind === "pdf";
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [failed, setFailed] = useState(false);
  const [zoom, setZoom] = useState(0);
  const [width, setWidth] = useState(0);
  const frame = useRef<HTMLDivElement>(null);
  const onFail = useCallback(() => setFailed(true), []);

  useEffect(() => {
    setDoc(null);
    setFailed(false);
    if (!pdf) return;
    let live = true;
    let close: (() => void) | undefined;
    (async () => {
      try {
        const [pdfjs, worker] = await Promise.all([import("pdfjs-dist"), import("pdfjs-dist/build/pdf.worker.min.mjs?url")]);
        pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
        const task = pdfjs.getDocument({ url });
        close = () => void task.destroy();
        if (!live) return close();
        const opened = await task.promise;
        if (live) setDoc(opened);
      } catch { if (live) setFailed(true); }
    })();
    return () => { live = false; close?.(); };
  }, [url, pdf]);

  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    const watch = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  const pages = doc ? Math.min(doc.numPages, MOST_PAGES) : 0;
  return (
    <section aria-label={`${name}'s CV`} className="flex flex-col min-h-0 h-full">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-border px-6 py-3 min-h-14">
        <p className="font-semibold min-w-0 truncate flex-1">{cv?.filename ?? "CV"}</p>
        {doc && (
          <div className="flex items-center gap-1" role="group" aria-label="Size on screen">
            <Button size="sm" variant="outline" disabled={zoom === 0} onClick={() => setZoom((z) => z - 1)}>Smaller</Button>
            <span className="px-2 tabular-nums text-sm" aria-live="polite">{ZOOMS[zoom] * 100}%</span>
            <Button size="sm" variant="outline" disabled={zoom === ZOOMS.length - 1} onClick={() => setZoom((z) => z + 1)}>Larger</Button>
          </div>
        )}
        {url && <Button size="sm" variant="outline" asChild><a href={url} target="_blank" rel="noopener noreferrer" download={cv?.filename}><Download className="w-4 h-4" /> Download</a></Button>}
      </div>
      <div ref={frame} className="flex-1 min-h-0 overflow-auto bg-background p-4 sm:p-6 space-y-4" tabIndex={0}>
        {!url ? (
          <Say title="No CV yet.">{name} has not added a CV to their profile.</Say>
        ) : kind === "other" ? (
          <Say title="This file cannot be shown here.">Only PDF and Word files open in the page. Download it to read it, or ask the candidate for a PDF.</Say>
        ) : failed ? (
          <Say title="The CV did not open.">The file may have been moved or locked. Try to download it.</Say>
        ) : kind === "word" ? (
          <WordCv url={url} name={name} onFail={onFail} />
        ) : !doc || !width ? <Loader label="Opening the CV" /> : (
          <>
            {Array.from({ length: pages }, (_, i) => <Page key={i} doc={doc} n={i + 1} of={doc.numPages} width={width * ZOOMS[zoom]} />)}
            {doc.numPages > pages && <p className="text-foreground-secondary">The first {pages} of {doc.numPages} pages. Download the file to read the rest.</p>}
          </>
        )}
      </div>
    </section>
  );
};

const Say = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <div className="flex items-start gap-4 max-w-md py-6">
    <FileText className="w-6 h-6 mt-1 text-primary" />
    <div>
      <p className="font-display font-extrabold text-h4 tracking-display">{title}</p>
      <p className="text-foreground-secondary mt-1">{children}</p>
    </div>
  </div>
);

const Page = ({ doc, n, of, width }: { doc: PDFDocumentProxy; n: number; of: number; width: number }) => {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [words, setWords] = useState("");
  useEffect(() => {
    let live = true;
    let task: RenderTask | undefined;
    (async () => {
      try {
        const page = await doc.getPage(n);
        const el = canvas.current;
        if (!live || !el) return;
        const natural = page.getViewport({ scale: 1 });
        const sharp = Math.min(window.devicePixelRatio || 1, 2);
        const viewport = page.getViewport({ scale: (width / natural.width) * sharp });
        el.width = Math.floor(viewport.width);
        el.height = Math.floor(viewport.height);
        task = page.render({ canvas: el, viewport });
        await task.promise;
        // The words behind the picture, for a screen reader.
        const text = await page.getTextContent();
        if (live) setWords(text.items.map((i) => ("str" in i ? i.str : "")).join(" "));
      } catch { /* the page was closed or redrawn */ }
    })();
    return () => { live = false; task?.cancel(); };
  }, [doc, n, width]);
  return (
    <article aria-label={`Page ${n} of ${of}`}>
      <canvas ref={canvas} style={{ width }} className="block max-w-none bg-card shadow-resting" aria-hidden="true" />
      <p className="sr-only">{words}</p>
    </article>
  );
};
