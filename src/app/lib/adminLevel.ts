/**
 * Admin permission levels (spec 4). The backend enforces them in
 * worker-vet-be/src/auth/admin-level.guard.ts; this only hides what the API would refuse.
 * - viewer: read-only.
 * - recruiter: candidates, jobs and the applicant pipeline.
 * - owner: also admins, the question bank and settings (departments, skills).
 * An admin with no level (created before levels existed) is an owner.
 */
import { useAuth } from '../context/AuthContext';

export type AdminLevel = 'owner' | 'recruiter' | 'viewer';

export const ADMIN_LEVELS: { value: AdminLevel; label: string; description: string }[] = [
  { value: 'owner', label: 'Owner', description: 'Everything, including admins, the question bank and settings.' },
  { value: 'recruiter', label: 'Recruiter', description: 'Candidates, jobs and the applicant pipeline.' },
  { value: 'viewer', label: 'Viewer', description: 'Read-only access.' },
];

export const levelLabel = (level?: string | null) =>
  ADMIN_LEVELS.find(l => l.value === effectiveLevel(level))?.label ?? 'Owner';

export const effectiveLevel = (level?: string | null): AdminLevel =>
  level === 'recruiter' || level === 'viewer' || level === 'owner' ? level : 'owner';

export interface AdminPermissions {
  level: AdminLevel;
  /** Deactivate candidates, create/edit/delete jobs, move applicants, add notes. */
  canManageHiring: boolean;
  /** Invite, change and remove admins. */
  canManageAdmins: boolean;
  /** Add, edit, import and delete questions, departments and skills. */
  canManageQuestionBank: boolean;
  /** Revoke a certificate (spec 7 S4; the server allows owners only). */
  canRevokeCertificates: boolean;
}

export const permissionsFor = (level?: string | null): AdminPermissions => {
  const l = effectiveLevel(level);
  return {
    level: l,
    canManageHiring: l !== 'viewer',
    canManageAdmins: l === 'owner',
    canManageQuestionBank: l === 'owner',
    canRevokeCertificates: l === 'owner',
  };
};

/** Permissions of the signed-in admin. */
export const useAdminPermissions = (): AdminPermissions => {
  const { user } = useAuth();
  return permissionsFor((user as { admin_level?: string | null } | null | undefined)?.admin_level);
};
