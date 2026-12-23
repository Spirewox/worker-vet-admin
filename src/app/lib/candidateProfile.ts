/**
 * Candidate profile facts (spec 4). Values mirror the backend enums in
 * worker-vet-be/src/user/dto/create-user.dto.ts.
 */
export const EDUCATION_LABEL: Record<string, string> = {
  ssce: 'SSCE / O-Level',
  ond: 'OND',
  nce: 'NCE',
  hnd: 'HND',
  bachelors: "Bachelor's",
  masters: "Master's",
  doctorate: 'Doctorate',
  other: 'Other',
};

export const AVAILABILITY_LABEL: Record<string, string> = {
  immediate: 'Immediately',
  two_weeks: 'Within 2 weeks',
  one_month_plus: 'In a month or more',
};

export interface CandidateProfileFacts {
  location?: string | null;
  years_experience?: number | null;
  highest_education?: string | null;
  availability?: string | null;
  expected_salary?: number | null;
  linkedin_url?: string | null;
}

export const formatExperience = (years?: number | null) =>
  years === null || years === undefined ? null : years === 0 ? 'Under 1 year' : `${years} yr${years === 1 ? '' : 's'}`;

export const formatNaira = (amount?: number | null) =>
  amount === null || amount === undefined ? null : `₦${Math.round(amount).toLocaleString('en-NG')}`;

/** Only http(s) links, so a stored value can never become a javascript: URL. */
export const safeLinkedIn = (url?: string | null) => (url && /^https?:\/\//i.test(url) ? url : null);

/** The sign-up facts as the profile endpoint sends them (`linkedin` there, `linkedin_url` on a row). */
export interface ProfileResponseFacts {
  location?: string | null;
  years_experience?: number | null;
  highest_education?: string | null;
  availability?: string | null;
  expected_salary?: number | null;
  linkedin?: string | null;
}

const filled = <T,>(...xs: (T | null | undefined)[]) => xs.find((x) => x !== null && x !== undefined && x !== "") ?? null;

/**
 * The sign-up facts for a record: whichever of the row the record was opened from and the profile
 * response has each one. A row from the talent pool or an interview carries none, so the profile fills them.
 */
export const mergeFacts = (row: CandidateProfileFacts, profile?: ProfileResponseFacts | null): CandidateProfileFacts => ({
  location: filled(row.location, profile?.location),
  years_experience: filled(row.years_experience, profile?.years_experience),
  highest_education: filled(row.highest_education, profile?.highest_education),
  availability: filled(row.availability, profile?.availability),
  expected_salary: filled(row.expected_salary, profile?.expected_salary),
  linkedin_url: filled(row.linkedin_url, profile?.linkedin),
});
