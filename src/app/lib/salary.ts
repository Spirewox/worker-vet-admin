import { salaryOf } from "./filters.ts";

/** A saved salary as it is shown. Some old ones were saved with a broken end: "₦50k - ₦NaNk" shows as "₦50k". */
export const salaryText = (saved?: string | null): string =>
  (saved ?? "").split(/\s+-\s+/).filter((end) => !/nan/i.test(end)).join(" - ").trim();

const thousands = (n: number) => (n < 1000 ? `₦${n}` : `₦${n / 1000}k`);

/** What is saved for the figures typed: "50000 - 80000" is "₦50k - ₦80k", one figure is "₦50k", none is nothing. */
export const salaryToSave = (typed?: string | null): string => {
  const words = salaryText(typed);
  // Anything but figures, such as "Negotiable", is kept as it was written.
  if (!/^[₦\d.,\skm-]*$/i.test(words)) return words;
  const pays = salaryOf(words);
  if (!pays || !pays[1]) return "";
  return pays[0] === pays[1] ? thousands(pays[0]) : `${thousands(pays[0])} - ${thousands(pays[1])}`;
};
