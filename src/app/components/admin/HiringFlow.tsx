import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import type { Interview, JobRef, Person } from "../../interface/hiring.interface";
import { HireForm } from "./HireForm";
import { InterviewForm } from "./InterviewForm";
import { InterviewRecord } from "./InterviewRecord";
import { OutcomeForm } from "./OutcomeForm";

export type HiringStep =
  | { step: "invite"; candidate?: Person; job?: JobRef | null }
  | { step: "record"; id: string }
  | { step: "change"; interview: Interview }
  | { step: "outcome"; interview: Interview }
  | { step: "hire"; candidate?: Person; job?: JobRef | null; interview?: string };

/** From the invitation to the job, one step leading to the next. Any page can open it at any step. */
export const HiringFlow = ({ start, onClose }: { start: HiringStep; onClose: () => void }) => {
  const [now, go] = useState(start);
  const navigate = useNavigate();
  const record = (i: Interview) => go({ step: "record", id: i._id });

  if (now.step === "invite") return <InterviewForm candidate={now.candidate} job={now.job} onClose={onClose} onSaved={record} />;
  if (now.step === "change") return <InterviewForm interview={now.interview} onClose={() => record(now.interview)} onSaved={record} />;
  if (now.step === "outcome") return (
    <OutcomeForm interview={now.interview} onClose={() => record(now.interview)} onSaved={(i) => {
      const next = i.outcome?.decision;
      if (next === "hire") go({ step: "hire", candidate: i.candidate, job: i.job, interview: i._id });
      else if (next === "second") go({ step: "invite", candidate: i.candidate, job: i.job });
      else record(i);
    }} />
  );
  if (now.step === "hire") return (
    <HireForm candidate={now.candidate} job={now.job} interview={now.interview} onClose={onClose} onSaved={(e) => {
      toast.success(`${e.candidate.full_name} is on record as hired.`);
      onClose();
      navigate(`/admin/employees/${e._id}`);
    }} />
  );
  return <InterviewRecord id={now.id} onClose={onClose} onChange={(interview) => go({ step: "change", interview })} onOutcome={(interview) => go({ step: "outcome", interview })}
    onHire={(i) => go({ step: "hire", candidate: i.candidate, job: i.job, interview: i._id })} />;
};
