import { shortJobLink } from "./shortLink";

// Where candidates see jobs. A shorter web address makes every link shorter:
// set VITE_CANDIDATE_URL to it once it points at the candidate app.
const SITE = import.meta.env.VITE_CANDIDATE_URL || "https://worker-vet.fudfarmerintelligence.com";

/** Where a candidate signs in. It opens their dashboard, which asks for a phone number when there is none. */
export const signInLink = `${SITE.replace(/\/+$/, "")}/login`;

/** The address to apply at, as printed on an ad. */
export const jobLink = (id?: string) => (id ? shortJobLink(SITE, id) : "");
