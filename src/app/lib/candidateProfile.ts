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
