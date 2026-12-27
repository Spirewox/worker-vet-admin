const extension = (path: string) => /\.([a-z0-9]+)$/i.exec(path)?.[1].toLowerCase();

/**
 * Whether a CV can be drawn in the page. The stored address says so first: older CVs were
 * saved under a name with no extension ("Ada Obi's cv"), so the name alone cannot tell.
 */
export const isPdfCv = (url: string, filename?: string) => {
  const stored = extension(new URL(url).pathname) ?? extension(filename?.trim() ?? "");
  return stored === "pdf";
};
