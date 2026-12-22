import { useSearchParams } from "react-router-dom";
import { readFilters, writeFilters, type Allowed, type FilterValues } from "../lib/filters";

/** The address as it is this moment. The one a screen was drawn with can be a change behind. */
export const addressNow = () => new URLSearchParams(window.location.search);

/**
 * The filters of one list, kept in the page's address, so that a filtered list
 * can be bookmarked, sent to a colleague, and found again on coming back. What is
 * typed in the search field stays out of it: that is often a person's name.
 */
export const useFilters = <F extends FilterValues>(none: F, allowed?: Allowed<F>) => {
  const [params, setParams] = useSearchParams();
  const now = readFilters(none, params, allowed);
  const put = (change: (was: F) => F) => {
    const at = addressNow();
    setParams(writeFilters(none, change(readFilters(none, at, allowed)), at), { replace: true });
  };
  return {
    f: now,
    set: (change: Partial<F>) => put((was) => ({ ...was, ...change })),
    /** Clears every answer. The order of the list is not one. */
    clear: () => put((was) => ("sort" in none ? { ...none, sort: was.sort } : none)),
    /** The filters as they stand in an address, to keep and to use again. */
    query: writeFilters(none, now).toString(),
    use: (query: string) => put(() => readFilters(none, new URLSearchParams(query), allowed)),
  };
};
