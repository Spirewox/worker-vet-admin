/** What a candidate tells employers about their work, beside their test record. */
export interface ProfileLink { label: string; url: string }
export interface WorkEntry { role: string; employer: string; from: string; to: string; summary: string }
export interface StudyEntry { course: string; school: string; year: string }

export interface CandidateProfile {
  headline: string;
  about: string;
  phone: string;
  location: string;
  linkedin: string;
  links: ProfileLink[];
  experience: WorkEntry[];
  education: StudyEntry[];
  cv?: { filename: string; url: string } | null;
  updated_at?: string;
  /** Sign-up facts (spec 4), sent with the profile so a record opened from anywhere can show them. */
  years_experience?: number | null;
  highest_education?: string | null;
  availability?: string | null;
  expected_salary?: number | null;
}

export const emptyProfile = (): CandidateProfile => ({
  headline: "", about: "", phone: "", location: "", linkedin: "", links: [], experience: [], education: [], cv: null,
});
