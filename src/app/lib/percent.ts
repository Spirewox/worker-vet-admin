// The one way the admin app writes a score or a rate. Tested in tests/percent.test.ts.
// Attempt percentages arrive as raw floats (11 of 20 → 55.00000000000001), so every
// screen and export rounds through here. Stored data is never changed.

/** The number, rounded to `digits` decimals (one by default, whole for 0), or null when unknown. */
export const roundPercent = (value?: number | string | null, digits = 1): number | null => {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  const f = 10 ** digits;
  const r = Math.round(n * f) / f;
  return Object.is(r, -0) ? 0 : r;
};

/** "55%", "66.7%", or "—" when unknown. A whole number never shows ".0". */
export const formatPercent = (value?: number | string | null, digits = 1): string => {
  const r = roundPercent(value, digits);
  return r === null ? "—" : `${r}%`;
};
