import type { PipelineStatus } from "../hooks/useCandidates";

export const STAGES: PipelineStatus[] = ["applied", "shortlisted", "interview", "offer", "hired", "rejected"];

export const STAGE: Record<PipelineStatus, string> = {
  applied: "Applied", shortlisted: "Shortlisted", interview: "Interview", offer: "Offer", hired: "Hired", rejected: "Not taken on",
};

/** The server's own rules, in worker-vet-be/src/job/application-pipeline.ts. It checks each move again. */
export const MOVES: Record<PipelineStatus, PipelineStatus[]> = {
  applied: ["shortlisted", "interview", "rejected"],
  shortlisted: ["applied", "interview", "offer", "rejected"],
  interview: ["shortlisted", "offer", "rejected"],
  offer: ["interview", "hired", "rejected"],
  hired: ["offer"],
  rejected: ["applied", "shortlisted"],
};

/** A score as a percentage (lib/percent.ts): one decimal at most, "—" when unknown. */
export { formatPercent as percent } from "./percent.ts";

export const duration = (seconds?: number | null) => {
  if (seconds == null) return "—";
  const h = Math.floor(seconds / 3600), m = Math.floor((seconds % 3600) / 60), s = Math.round(seconds % 60);
  return h ? `${h} h ${m} min` : m ? `${m} min${s ? ` ${s} s` : ""}` : `${s} s`;
};

/** Page numbers with the gaps closed up: 1 … 5 6 7 … 34. A gap of one page shows that page. */
export const pageWindow = (page: number, pages: number, spread = 1): (number | "gap")[] => {
  const shown = [...new Set([1, pages, ...Array.from({ length: spread * 2 + 1 }, (_, i) => page - spread + i)])].filter((p) => p >= 1 && p <= pages).sort((a, b) => a - b);
  return shown.flatMap((p, i) => {
    const gap = i ? p - shown[i - 1] : 1;
    return gap === 1 ? [p] : gap === 2 ? [p - 1, p] : ["gap" as const, p];
  });
};
