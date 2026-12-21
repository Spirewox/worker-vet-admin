import { createContext, useCallback, useContext, useRef, useState } from "react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogTitle } from "../ui/alert-dialog";
import { buttonVariants } from "../ui/button";

interface Question {
  /** The question, as a headline: "Delete this job?" */
  title: string;
  /** What will happen, and whether it can be undone. */
  body: string;
  /** The button that goes ahead, named for what it does. */
  yes: string;
  no?: string;
}

const Ask = createContext<(q: Question) => Promise<boolean>>(async () => false);

/** `if (!(await confirm({ … }))) return;` before anything that cannot be undone. */
// eslint-disable-next-line react-refresh/only-export-components
export const useConfirm = () => useContext(Ask);

export const ConfirmProvider = ({ children }: { children: React.ReactNode }) => {
  const [question, setQuestion] = useState<Question>();
  const [open, setOpen] = useState(false);
  const answer = useRef<(yes: boolean) => void>(undefined);
  // Where the cursor was, so it can go back there.
  const asked = useRef<Element>(null);
  const settle = (yes: boolean) => { setOpen(false); answer.current?.(yes); answer.current = undefined; };
  const ask = useCallback((q: Question) => new Promise<boolean>((done) => {
    answer.current?.(false);
    answer.current = done;
    asked.current = document.activeElement;
    setQuestion(q);
    setOpen(true);
  }), []);
  return (
    <Ask.Provider value={ask}>
      {children}
      <AlertDialog open={open} onOpenChange={(next) => !next && settle(false)}>
        <AlertDialogContent className="rounded-card bg-card gap-3" onCloseAutoFocus={(e) => { e.preventDefault(); if (asked.current instanceof HTMLElement) asked.current.focus(); }}>
          <AlertDialogTitle className="font-display font-extrabold text-h4 tracking-display text-left">{question?.title}</AlertDialogTitle>
          <AlertDialogDescription className="text-body text-left text-foreground-secondary">{question?.body}</AlertDialogDescription>
          <div className="flex flex-wrap gap-2 mt-3 sm:justify-end">
            <AlertDialogCancel className={buttonVariants({ variant: "outline" })}>{question?.no ?? "Keep it"}</AlertDialogCancel>
            <AlertDialogAction className={buttonVariants({ variant: "destructive" })} onClick={() => settle(true)}>{question?.yes}</AlertDialogAction>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </Ask.Provider>
  );
};
