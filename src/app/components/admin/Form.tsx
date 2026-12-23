import { useId, useRef } from "react";
import { Dropdown } from "../brand/Dropdown";
import { FlatIcon, X, traitIcon } from "../brand/icons";
import { useConfirm } from "../brand/Confirm";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "../ui/dialog";
import { Label } from "../ui/label";
import { Textarea } from "../ui/textarea";
import type { TraitRating } from "../../interface/hiring.interface";
import { RATING } from "../../lib/hiring";
import type { DraftRatings } from "./ratings";
import { formatPercent } from "../../lib/percent";

/** A label, its control, and what is wrong or what to know. */
export const Field = ({ label, id, hint, problem, children }: { label: string; id: string; hint?: string; problem?: string; children: React.ReactNode }) => (
  <div className="space-y-2 min-w-0" data-problem={problem ? "" : undefined}>
    <Label htmlFor={id}>{label}</Label>
    {children}
    {(problem || hint) && <p id={`${id}-note`} role={problem ? "alert" : undefined} className={`text-sm ${problem ? "text-destructive" : "text-muted-foreground"}`}>{problem || hint}</p>}
  </div>
);

/** A form over the page. Closing it half written asks first; a refused save goes to the first problem. */
export const FormDialog = ({ title, lead, yes, busy, dirty, aside, onSubmit, onClose, children }: {
  title: string; lead?: React.ReactNode;
  /** The main button, named for what it does. */
  yes: string;
  busy?: boolean;
  /** Something was typed that would be lost. */
  dirty?: boolean;
  aside?: React.ReactNode;
  /** Return false when something still has to be filled in. */
  onSubmit: () => boolean | void;
  onClose: () => void;
  children: React.ReactNode;
}) => {
  const confirm = useConfirm();
  const form = useRef<HTMLFormElement>(null);
  const formId = useId();
  const leave = async () => {
    if (busy) return;
    if (dirty && !(await confirm({ title: "Leave without saving?", body: "What you wrote here is lost.", yes: "Leave", no: "Keep writing" }))) return;
    onClose();
  };
  // A form with one thing to type starts there. autoFocus is not enough: over another dialog it is taken back.
  const begin = (e: Event) => {
    const first = form.current?.querySelector<HTMLElement>("[data-start]");
    if (first) { e.preventDefault(); first.focus(); }
  };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (busy || onSubmit() !== false) return;
    setTimeout(() => form.current?.querySelector<HTMLElement>("[data-problem] :is(input, textarea, button)")?.focus());
  };
  return (
    <Dialog open onOpenChange={(open) => { if (!open) leave(); }}>
      <DialogContent className={`${aside ? "sm:max-w-5xl" : "sm:max-w-2xl"} max-h-[94dvh] p-0 gap-0 rounded-card bg-card overflow-hidden grid-rows-[auto_minmax(0,1fr)_auto] [&>button:last-child]:hidden`}
        onOpenAutoFocus={begin}
        {...(lead ? {} : { "aria-describedby": undefined })}>
        <header className="flex items-start gap-4 border-b border-border px-6 py-5">
          <div className="min-w-0 flex-1">
            <DialogTitle className="font-display font-extrabold text-h4 tracking-display leading-tight">{title}</DialogTitle>
            {lead && <DialogDescription className="mt-1">{lead}</DialogDescription>}
          </div>
          <Button type="button" variant="ghost" size="icon" aria-label="Close" onClick={leave}><X className="w-5 h-5" /></Button>
        </header>
        <div className={`min-h-0 overflow-y-auto ${aside ? "lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,380px)]" : ""}`}>
          <form id={formId} ref={form} noValidate onSubmit={submit} className="space-y-6 p-6">{children}</form>
          {aside && <aside className="bg-background p-6 border-t lg:border-t-0 lg:border-l border-border">{aside}</aside>}
        </div>
        <footer className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3 border-t border-border px-6 py-4">
          <Button type="button" variant="ghost" disabled={busy} onClick={leave}>Cancel</Button>
          <Button type="submit" form={formId} disabled={busy}>{busy ? "Saving" : yes}</Button>
        </footer>
      </DialogContent>
    </Dialog>
  );
};

/** One rating for each trait that was seen, each with an example of what was seen. */
export const RatingFields = ({ traits, draft, onChange, problems, scores }: {
  traits: string[];
  draft: DraftRatings;
  onChange: (next: DraftRatings) => void;
  problems: Record<string, string>;
  /** The test score of each trait, to read beside. Keyed in small letters. */
  scores?: Map<string, number>;
}) => {
  const own = useId();
  return (
    <ul className="divide-y divide-border border-y border-border">
      {traits.map((trait) => {
        const r = draft[trait];
        const score = scores?.get(trait.toLowerCase());
        const field = `${own}-${trait}`;
        const set = (rating?: number) => {
          const next = { ...draft };
          if (rating) next[trait] = { rating, example: r?.example ?? "" }; else delete next[trait];
          onChange(next);
        };
        return (
          <li key={trait} className="py-4 space-y-3" data-problem={problems[trait] ? "" : undefined}>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
              <FlatIcon name={traitIcon(trait)} className="w-10 h-10" />
              <div className="min-w-0 flex-1 basis-32">
                <p className="font-semibold">{trait}</p>
                <p className="text-sm text-muted-foreground">{r ? RATING[r.rating - 1] : score != null ? `${formatPercent(score, 0)} in the test` : "Not rated"}</p>
              </div>
              <div role="group" aria-label={`Rating for ${trait}`} className="flex gap-1.5">
                {RATING.map((word, i) => (
                  <button key={word} type="button" className="wv-toggle font-semibold" aria-pressed={r?.rating === i + 1} aria-label={`${i + 1}, ${word}`}
                    onClick={() => set(r?.rating === i + 1 ? undefined : i + 1)}>{i + 1}</button>
                ))}
              </div>
            </div>
            {r && (
              <Field label="What did you see?" id={field} problem={problems[trait]}>
                <Textarea id={field} rows={2} value={r.example} aria-invalid={!!problems[trait]} aria-describedby={problems[trait] ? `${field}-note` : undefined}
                  onChange={(e) => onChange({ ...draft, [trait]: { ...r, example: e.target.value } })} />
              </Field>
            )}
          </li>
        );
      })}
    </ul>
  );
};

/** Ratings that were written down. */
export const RatingList = ({ ratings }: { ratings: TraitRating[] }) => (
  <ul className="space-y-3">
    {ratings.map((r) => (
      <li key={r.trait} className="grid grid-cols-[2.5rem_minmax(0,1fr)] gap-3">
        <span className="font-display font-extrabold text-h4 leading-tight tabular-nums" aria-label={`${r.rating} of 5`}>{r.rating}<span className="text-sm font-sans font-normal text-muted-foreground" aria-hidden="true">/5</span></span>
        <div><p className="font-semibold">{r.trait}</p><p className="text-foreground-secondary break-words">{r.example}</p></div>
      </li>
    ))}
  </ul>
);

/** Two answers side by side. */
export function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium">{label}</legend>
      <div className="flex flex-wrap gap-2 pt-2">
        {options.map((o) => <button key={o.value} type="button" className="wv-filter min-h-11!" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>{o.label}</button>)}
      </div>
    </fieldset>
  );
}

/** A person from the candidates on record. */
export const PersonPicker = ({ id, people, value, onChange }: { id: string; people: { _id: string; full_name: string; email: string }[]; value: string; onChange: (id: string) => void }) => (
  <Dropdown id={id} search placeholder="Choose a candidate" value={value} onChange={onChange} options={people.map((p) => ({ value: p._id, label: p.full_name, hint: p.email }))} />
);
