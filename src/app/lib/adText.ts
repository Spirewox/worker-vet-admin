import { BULLET, plainJobText } from "./jobText.ts";

/** The most a job ad says about the work. More than this is too small to read on a phone. */
export const AD_DESCRIPTION = 180;

/** The start of a job's description, short enough for an ad: whole sentences where they fit. */
export const shortDescription = (value?: string | null, most = AD_DESCRIPTION): string => {
  const text = (value ?? "").split(/\r?\n/).map((l) => plainJobText(l.replace(BULLET, "")).trim()).filter(Boolean).join(" ").replace(/\s+/g, " ");
  if (text.length <= most) return text;
  let kept = "";
  for (const sentence of text.split(/(?<=[.!?])\s+/)) {
    const next = kept ? `${kept} ${sentence}` : sentence;
    if (next.length > most) break;
    kept = next;
  }
  if (kept) return kept;
  const cut = text.slice(0, most);
  return `${cut.slice(0, cut.lastIndexOf(" ") > 0 ? cut.lastIndexOf(" ") : most - 1).replace(/[\s,;:.]+$/, "")}…`;
};
