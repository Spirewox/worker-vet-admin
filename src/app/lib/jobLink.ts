import { shortJobLink } from "./shortLink";

// Where candidates see jobs. A shorter web address makes every link shorter:
// set VITE_CANDIDATE_URL to it once it points at the candidate app.
const SITE = import.meta.env.VITE_CANDIDATE_URL || "https://worker-vet.fudfarmerintelligence.com";

/** The address to apply at, as printed on an ad. */
export const jobLink = (id?: string) => (id ? shortJobLink(SITE, id) : "");
