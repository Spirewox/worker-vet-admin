import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Decision, Dismissal, Employee, Interview, LeavingWay, Reply, TraitRating, Way } from "../interface/hiring.interface";
import { axiosGet, axiosPatch, axiosPost } from "../lib/api";
import { isOn } from "../lib/features";

const list = <T,>(sent: unknown): T[] => (Array.isArray(sent) ? sent : (sent as { data?: T[] } | null)?.data ?? []) as T[];
const query = (params: Record<string, string | undefined>) => {
  const q = new URLSearchParams(Object.entries(params).filter((p): p is [string, string] => !!p[1])).toString();
  return q && `?${q}`;
};

export const useInterviews = (search = "") => useQuery({
  queryKey: ["interviews", search],
  enabled: isOn("interviews"),
  queryFn: async () => list<Interview>(await axiosGet(`interviews${query({ search })}`, true)),
  placeholderData: (before) => before,
  retry: false,
});
export const useEmployees = (params: { search?: string; candidate?: string } = {}, enabled = true) => useQuery({
  queryKey: ["employees", params],
  enabled: enabled && isOn("employees"),
  queryFn: async () => list<Employee>(await axiosGet(`employees${query(params)}`, true)),
  placeholderData: params.candidate ? undefined : (before) => before,
  retry: false,
});
export const useEmployee = (id?: string) => useQuery({
  queryKey: ["employee", id],
  enabled: !!id && isOn("employees"),
  queryFn: async () => (await axiosGet(`employees/${id}`, true)) as Employee,
  retry: false,
});
/** Read only when it is asked for: each reading is logged. Never kept. */
export const useDismissal = (id: string, wanted: boolean) => useQuery({
  queryKey: ["dismissal", id],
  enabled: wanted && isOn("employees"),
  queryFn: async () => (await axiosGet(`employees/${id}/dismissal`, true)) as Dismissal,
  gcTime: 0,
  staleTime: Infinity,
  refetchOnWindowFocus: false,
  retry: false,
});

export interface NewInterview {
  candidate: string; job?: string; starts_at: string; minutes: number; held: Interview["held"]; place: string;
  interviewer: string; extra?: string; call_number?: string; send_email: boolean; message: { subject: string; body: string };
}
export interface InterviewChange extends Partial<Omit<NewInterview, "candidate" | "job">> { status?: "cancelled" }
export interface Outcome { came: boolean; decision: Decision; notes: string; ratings: TraitRating[] }
export type Leaving = { on: string; way: LeavingWay; note?: string; dismissal?: Pick<Dismissal, "ground" | "what_happened" | "decided_by" | "own_account"> };

/** Every change goes through here, so each list that shows it is read again. */
const useChange = <T, R>(send: (input: T) => Promise<R>, also: string[] = []) => {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: send,
    onSuccess: () => Promise.all(["interviews", "employees", "employee", "job-applicants", "candidate-applications", "candidates", "jobs", "candidate-history", "admin-audit-log", "analytics-funnel", ...also].map((key) => cache.invalidateQueries({ queryKey: [key] }))),
  });
};
/** The number stands on the person, so every list that carries the person is read again. */
export const useSavePhone = () => useChange(async ({ id, phone }: { id: string; phone: string }) => axiosPatch(`users/candidates/${id}`, { phone }, true), ["talent-pool", "candidate-profile", "job-recommended"]);
export const useInvite = () => useChange(async (body: NewInterview) => (await axiosPost("interviews", body, true)) as Interview);
export const useChangeInterview = () => useChange(async ({ id, ...body }: InterviewChange & { id: string }) => (await axiosPatch(`interviews/${id}`, body, true)) as Interview);
export const useAddContact = () => useChange(async ({ id, ...body }: { id: string; way: Way; reply?: Reply; note?: string }) => (await axiosPost(`interviews/${id}/contacts`, body, true)) as Interview);
export const useRecordOutcome = () => useChange(async ({ id, ...body }: Outcome & { id: string }) => (await axiosPost(`interviews/${id}/outcome`, body, true)) as Interview);
export const useHire = () => useChange(async (body: { candidate: string; interview?: string; job?: string; job_title: string; employer_name?: string; started_on: string }) => (await axiosPost("employees", body, true)) as Employee);
export const useAddToRecord = (id: string) => useChange(async (add:
  | { to: "reviews"; body: { on: string; ratings: TraitRating[]; summary: string } }
  | { to: "promotions"; body: { on: string; to: string; reason: string } }
  | { to: "leaving"; body: Leaving }
  | { to: `entries/${string}/corrections`; body: { text: string } }) => (await axiosPost(`employees/${id}/${add.to}`, add.body, true)) as Employee);
