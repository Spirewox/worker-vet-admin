/**
 * Job descriptions are typed or pasted as plain text, often with chat or markdown marks:
 * **bold**, *bold* (as WhatsApp writes it) and lines that start with a bullet.
 */

/** The bullet that starts a line. A minus before a figure ("-18°C") and the star of "*bold*" are not bullets. */
export const BULLET = /^\s*(?:[•●⚫○◦▪■‣➢✓✔·]|[-–](?!\d)|\*(?!\*)(?!\S[^*\n]*\*))\s*/;

export interface Run { text: string; bold: boolean }

/** A line cut into plain and bold runs. A star that marks nothing ("5 * 4", "5*4*3") stays as it was typed. */
export const boldRuns = (line: string): Run[] => {
  const runs: Run[] = [];
  const add = (text: string, bold: boolean) => {
    const last = runs[runs.length - 1];
    if (last && last.bold === bold) last.text += text;
    else if (text) runs.push({ text, bold });
  };
  const mark = /\*\*(?!\s)([^*\n]*[^*\s])\*\*|\*(?!\s)([^*\n]*[^*\s])\*/g;
  let from = 0;
  for (let m = mark.exec(line); m; m = mark.exec(line)) {
    const inWord = m[2] !== undefined && (/\w/.test(line[m.index - 1] ?? "") || /\w/.test(line[mark.lastIndex] ?? ""));
    add(line.slice(from, m.index), false);
    add(inWord ? m[0] : m[1] ?? m[2], !inWord);
    from = mark.lastIndex;
  }
  add(line.slice(from), false);
  return runs;
};

/** The words alone, for places that cannot show bold. */
export const plainJobText = (value?: string | null): string =>
  (value ?? "").split(/\r?\n/).map((line) => boldRuns(line.replace(/^(\s*)\*(?=\s)/, "$1•")).map((r) => r.text).join("")).join("\n");
