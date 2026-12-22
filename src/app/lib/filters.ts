// What every filtered list shares: filters kept in the page's address, and the
// tests a record is put to. Tested in tests/filters.test.ts.

/** One choice is text, several are a list. Empty means "any". */
export type FilterValues = Record<string, string | string[]>;
/** The only answers a question takes. Anything else in an address is ignored. */
export type Allowed<F> = Partial<Record<keyof F, readonly string[]>>;

export const readFilters = <F extends FilterValues>(none: F, params: URLSearchParams, allowed: Allowed<F> = {}): F =>
  Object.fromEntries(Object.entries(none).map(([key, empty]) => {
    const ok = allowed[key as keyof F];
    const sent = params.getAll(key).filter((v) => v && (!ok || ok.includes(v)));
    return [key, Array.isArray(empty) ? [...new Set(sent)] : sent[0] ?? empty];
  })) as F;

/** The address with these filters in it. Whatever else it holds stays. */
export const writeFilters = <F extends FilterValues>(none: F, now: F, params: URLSearchParams | string = ""): URLSearchParams => {
  const next = new URLSearchParams(params);
  for (const [key, empty] of Object.entries(none)) {
    next.delete(key);
    const value = now[key];
    if (Array.isArray(value)) for (const v of value) next.append(key, v);
    else if (value && value !== empty) next.set(key, value);
  }
  return next;
};

/** A typed number, or undefined when there is none. */
export const typedNumber = (text: string) => {
  const n = Number(text.replace(/[,\s]/g, ""));
  return text.trim() === "" || !Number.isFinite(n) ? undefined : n;
};

export const isOneOf = (chosen: string[], value?: string | null) => !chosen.length || (!!value && chosen.includes(value));

/** The two ends of a range, the right way round however they were typed. */
export const ends = <T extends string | number>(from?: T, to?: T): [T | undefined, T | undefined] =>
  from !== undefined && to !== undefined && from > to ? [to, from] : [from, to];

/** Something with no figure is in no range. */
export const isWithin = (value: number | null | undefined, from: string, to: string) => {
  const [low, high] = ends(typedNumber(from), typedNumber(to));
  if (low === undefined && high === undefined) return true;
  return value != null && value >= (low ?? -Infinity) && value <= (high ?? Infinity);
};
/** Days are YYYY-MM-DD, first and last included. */
export const isBetween = (day: string | null | undefined, from: string, to: string) => {
  const [first, last] = ends(from || undefined, to || undefined);
  if (!first && !last) return true;
  return !!day && (!first || day >= first) && (!last || day <= last);
};

/** The least and most a salary can be, from words such as "₦240k - ₦280k". */
export const salaryOf = (words?: string | null): [low: number, high: number] | null => {
  const found = [...(words ?? "").replace(/,/g, "").matchAll(/(\d+(?:\.\d+)?)\s*([km])?/gi)].map(([, n, unit]) => ({ n: Number(n), unit: unit?.toLowerCase() }));
  if (!found.length) return null;
  const last = found[Math.min(found.length, 2) - 1];
  // "240 - 280k" means thousands at both ends.
  const all = found.slice(0, 2).map(({ n, unit }) => { const u = unit ?? (n < 1000 ? last.unit : undefined); return n * (u === "k" ? 1e3 : u === "m" ? 1e6 : 1); });
  return [Math.min(...all), Math.max(...all)];
};
/** Whether any part of the salary falls in the range asked for. */
export const paysWithin = (words: string | undefined, from: string, to: string) => {
  const [low, high] = ends(typedNumber(from), typedNumber(to));
  if (low === undefined && high === undefined) return true;
  const pays = salaryOf(words);
  return !!pays && pays[1] >= (low ?? -Infinity) && pays[0] <= (high ?? Infinity);
};

/** Each different value once, in order, for a list to choose from. */
export const choicesFrom = (values: (string | null | undefined)[]) =>
  [...new Set(values.map((v) => v?.trim()).filter((v): v is string => !!v))].sort((a, b) => a.localeCompare(b)).map((value) => ({ value, label: value }));

/** "40 to 80", "40 or more", "80 or less". Null when neither end is given. */
export const spanWords = (from: string, to: string, show: (n: number) => string = String) => {
  const [low, high] = ends(typedNumber(from), typedNumber(to));
  if (low === undefined) return high === undefined ? null : `${show(high)} or less`;
  return high === undefined ? `${show(low)} or more` : low === high ? show(low) : `${show(low)} to ${show(high)}`;
};
export const daysWords = (from: string, to: string, show: (day: string) => string) => {
  const [first, last] = ends(from || undefined, to || undefined);
  if (!first) return last ? `until ${show(last)}` : null;
  return !last ? `from ${show(first)}` : first === last ? show(first) : `${show(first)} to ${show(last)}`;
};
