import { BULLET, plainJobText } from "./jobText";

/** A job's requirements as separate points, however they were typed or stored. */
export const requirementPoints = (value?: string | string[] | null): string[] =>
  (Array.isArray(value) ? value : [value ?? ""])
    .flatMap((v) => v.split(/\r?\n/))
    .map((v) => plainJobText(v.replace(BULLET, "")).replace(/^\s*\d+[.)]\s*/, "").trim())
    .filter(Boolean);
