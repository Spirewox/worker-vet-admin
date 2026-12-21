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
}

export const emptyProfile = (): CandidateProfile => ({
  headline: "", about: "", phone: "", location: "", linkedin: "", links: [], experience: [], education: [], cv: null,
});
