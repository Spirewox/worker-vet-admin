import { useQuery } from "@tanstack/react-query";
import { axiosGet } from "../lib/api";
import { isOn } from "../lib/features";

export type CertificateType = "assessment" | "training";
/** "expired": past its validity (settings/assessment-config validity_days), not revoked. */
export type CertificateStatus = "issued" | "revoked" | "expired";

export interface AdminCertificate {
  _id: string;
  certificate_id: string;
  candidate: { _id: string; full_name: string; email: string };
  type: CertificateType;
  title: string;
  score?: number;
  /** The character traits the certificate bundles, each one passed. */
  traits?: { skill_name: string; percentage: number }[];
  status: CertificateStatus;
  issued_at: string;
  /** Issue date + the certificate validity in Settings. */
  valid_until?: string;
}

const fetchCertificates = async () => {
  const response = await axiosGet(`certificates`, true);
  if (Array.isArray(response)) return response as AdminCertificate[];
  return (response?.data ?? []) as AdminCertificate[];
};

export const useCertificates = (enabled = true) => {
  return useQuery({
    queryKey: ["admin-certificates"],
    enabled: enabled && isOn("certificates"),
    queryFn: fetchCertificates,
    retry: false,
  });
};
