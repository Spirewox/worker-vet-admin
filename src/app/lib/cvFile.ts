const extension = (path: string) => /\.([a-z0-9]+)$/i.exec(path)?.[1].toLowerCase();

export type CvKind = "pdf" | "word" | "other";

/**
 * How a CV can be shown. The stored address says so first: older CVs were saved under a name
 * with no extension ("Ada Obi's cv"), so the name alone cannot tell. Word files are stored with
 * no extension in the address either, so a CV with none anywhere is read as Word.
 */
export const cvKind = (url: string, filename?: string): CvKind => {
  const stored = extension(new URL(url).pathname) ?? extension(filename?.trim() ?? "");
  if (stored === "pdf") return "pdf";
  return stored === undefined || stored === "docx" ? "word" : "other";
};

/** Only web and email links in a CV can be followed; never `javascript:` or the like. */
export const isSafeCvLink = (href: string | null) => /^(https?:\/\/|mailto:)/i.test(href?.trim() ?? "");
