import type { TraitRating } from "../../interface/hiring.interface";

/** Ratings as they are being filled in. A trait that is not here was not seen. */
export type DraftRatings = Record<string, { rating: number; example: string }>;

export const readRatings = (draft: DraftRatings): TraitRating[] => Object.entries(draft).map(([trait, r]) => ({ trait, rating: r.rating, example: r.example.trim() }));
/** A number alone says nothing later, so each rating needs what was seen. */
export const missingExamples = (draft: DraftRatings): Record<string, string> =>
  Object.fromEntries(Object.entries(draft).filter(([, r]) => !r.example.trim()).map(([trait]) => [trait, "Write what you saw, so the rating can be understood later."]));
