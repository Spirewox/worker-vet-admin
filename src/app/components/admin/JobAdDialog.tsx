import { useEffect, useId, useRef, useState } from "react";
import { toast } from "react-toastify";
import { CopyField } from "../brand/CopyField";
import { Copy, Download } from "../brand/icons";
import { FilterChips } from "../brand/FilterPanel";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "../ui/dialog";
import { Input } from "../ui/input";
import { Textarea } from "../ui/textarea";
import type { IJob } from "../../interface/job.interface";
import {
  AD_FIGURES, AD_LAYOUTS, AD_PHOTOS, AD_SIZES, adBlob, adCaption, adFileName, adFromJob, drawJobAd,
  type AdDesign, type AdWords,
} from "../../lib/jobAd";
import { AD_DESCRIPTION } from "../../lib/adText";

/** The picture itself. Redraws as the words change, and says what did not fit. */
export const JobAdCanvas = ({ words, design, onCut, ref, className = "" }: {
  words: AdWords; design: AdDesign; onCut?: (cut: string[]) => void; ref?: React.RefObject<HTMLCanvasElement | null>; className?: string;
}) => {
  const own = useRef<HTMLCanvasElement>(null);
  const canvas = ref ?? own;
  const [failed, setFailed] = useState(false);
  const key = JSON.stringify([words, design]);
  useEffect(() => {
    let live = true;
    const wait = setTimeout(() => {
      const [w, d] = JSON.parse(key) as [AdWords, AdDesign];
      if (!canvas.current) return;
      drawJobAd(canvas.current, w, d, () => live)
        .then(({ cut }) => { if (live) { setFailed(false); onCut?.(cut); } })
        .catch(() => { if (live) setFailed(true); });
    }, 120);
    return () => { live = false; clearTimeout(wait); };
    // `key` holds the words and the design; the callbacks do not change the picture.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return (
    <>
      <canvas ref={canvas} width={1080} height={1350} role="img" aria-label={`Job ad for ${words.title || "this job"}`} className={`max-w-full h-auto rounded-card shadow-raised ${className}`} />
      {failed && <p role="alert" className="mt-3 text-destructive">The ad was not drawn. Close this and open it again.</p>}
    </>
  );
};

const joined = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

/** Turns a job into a picture to post, with the words still open to change. */
export const JobAdDialog = ({ job, onClose }: { job: IJob; onClose: () => void }) => {
  const [start] = useState(() => adFromJob(job));
  const [words, setWords] = useState(start.words);
  const [points, setPoints] = useState(start.words.points.join("\n"));
  const [design, setDesign] = useState(start.design);
  const [cut, setCut] = useState<string[]>([]);
  const canvas = useRef<HTMLCanvasElement>(null);
  const id = useId();
  const set = (part: Partial<AdWords>) => setWords((w) => ({ ...w, ...part }));

  const download = async () => {
    if (!canvas.current) return;
    try {
      const url = URL.createObjectURL(await adBlob(canvas.current));
      const a = document.createElement("a");
      a.href = url;
      a.download = adFileName(words, design.size);
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) { toast.error(e instanceof Error ? e.message : "The picture was not made. Try again."); }
  };
  const copyImage = async () => {
    if (!canvas.current) return;
    try {
      await navigator.clipboard.write([new ClipboardItem({ "image/png": adBlob(canvas.current) })]);
      toast.success("Picture copied.");
    } catch { toast.error("This browser did not copy the picture. Download it instead."); }
  };
  const copyCaption = async () => {
    try {
      await navigator.clipboard.writeText(adCaption(words, design.layout));
      toast.success("Caption copied.");
    } catch { toast.error("The caption was not copied. Try again."); }
  };

  const field = (name: "title" | "employer" | "location" | "salary", label: string, hint?: string) => (
    <div className="space-y-2">
      <label htmlFor={`${id}-${name}`} className="block font-semibold">{label}</label>
      <Input id={`${id}-${name}`} value={words[name]} placeholder={hint} onChange={(e) => set({ [name]: e.target.value })} />
    </div>
  );

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-5xl max-h-[92dvh] overflow-y-auto p-0 gap-0 rounded-card bg-card">
        <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
          <div className="bg-background">
            <div className="p-6 lg:sticky lg:top-0">
            <JobAdCanvas ref={canvas} words={words} design={design} onCut={setCut} className="max-h-[42dvh] lg:max-h-[80dvh] w-auto" />
            {!!cut.length && <p role="status" className="mt-4 text-foreground-secondary">Too long to show in full: {joined(cut)}. Shorten the words, or choose a taller size.</p>}
            </div>
          </div>
          <div className="p-6 flex flex-col gap-5 min-w-0">
            <div className="pr-8">
              <DialogTitle className="font-display font-extrabold text-h3 tracking-display">Make the job ad.</DialogTitle>
              <DialogDescription className="mt-2">Drawn from the job. What you change here changes the picture only.</DialogDescription>
            </div>
            <FilterChips label="Layout" value={design.layout} onChange={(layout) => setDesign((d) => ({ ...d, layout }))} options={AD_LAYOUTS} />
            <FilterChips label="Size" value={design.size} onChange={(size) => setDesign((d) => ({ ...d, size }))} options={AD_SIZES} />
            {design.layout === "figure" && (
              <FilterChips label="Figure" value={design.figure} onChange={(figure) => setDesign((d) => ({ ...d, figure }))} options={AD_FIGURES} />
            )}
            {design.layout === "description" && (
              <FilterChips label="Photograph" value={design.photo} onChange={(photo) => setDesign((d) => ({ ...d, photo }))} options={AD_PHOTOS} />
            )}
            <div className="grid sm:grid-cols-2 gap-4">
              {field("title", "Job title")}
              {field("employer", "Employer", "Our client")}
              {field("location", "Location")}
              {field("salary", "Salary")}
            </div>
            {design.layout === "description" && (
              <div className="space-y-2">
                <label htmlFor={`${id}-description`} className="block font-semibold">Short description</label>
                <Textarea id={`${id}-description`} rows={4} maxLength={AD_DESCRIPTION} value={words.description} aria-describedby={`${id}-description-hint`}
                  onChange={(e) => set({ description: e.target.value })} />
                <p id={`${id}-description-hint`} className="text-sm text-muted-foreground">What the work is, in two or three sentences. {words.description.length} of {AD_DESCRIPTION} characters.</p>
              </div>
            )}
            {design.layout === "requirements" && (
              <div className="space-y-2">
                <label htmlFor={`${id}-points`} className="block font-semibold">What you need, one to a line</label>
                <Textarea id={`${id}-points`} rows={5} value={points}
                  onChange={(e) => { setPoints(e.target.value); set({ points: e.target.value.split("\n").map((p) => p.trim()).filter(Boolean) }); }} />
              </div>
            )}
            {words.link && <CopyField label="Link to apply, printed on the ad" url={words.link} />}
            <div className="flex flex-wrap gap-3 pt-2">
              <Button onClick={download}><Download className="w-4 h-4" /> Download the picture</Button>
              <Button variant="outline" onClick={copyImage}><Copy className="w-4 h-4" /> Copy the picture</Button>
              <Button variant="outline" onClick={copyCaption}><Copy className="w-4 h-4" /> Copy a caption</Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
