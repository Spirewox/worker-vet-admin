import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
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

/**
 * What the server sent back goes straight into every list that holds it, so an open record shows the
 * change at once (a cancelled interview loses its actions) instead of waiting for the lists to be read again.
 */
const withSaved = <X extends { _id: string }>(list: X[] | undefined, saved: X) => list?.map((x) => (x._id === saved._id ? saved : x));
const putInterview = (cache: QueryClient, saved: unknown) => {
  if (!saved || typeof saved !== "object" || !("_id" in saved)) return;
  const { email: _email, ...i } = saved as Interview & { email?: unknown }; void _email;
  cache.setQueriesData<Interview[]>({ queryKey: ["interviews"] }, (list) => withSaved(list, i));
};
const putEmployee = (cache: QueryClient, saved: unknown) => {
  if (!saved || typeof saved !== "object" || !("_id" in saved)) return;
  const e = saved as Employee;
  cache.setQueryData(["employee", e._id], e);
  cache.setQueriesData<Employee[]>({ queryKey: ["employees"] }, (list) => withSaved(list, e));
};
const putPhone = (cache: QueryClient, { id, phone }: { id: string; phone: string }) => {
  const swap = <X extends { candidate: { _id: string } }>(x: X) => (x.candidate._id === id ? { ...x, candidate: { ...x.candidate, phone } } : x);
  cache.setQueriesData<Interview[]>({ queryKey: ["interviews"] }, (list) => list?.map(swap));
  cache.setQueriesData<Employee[]>({ queryKey: ["employees"] }, (list) => list?.map(swap));
  cache.setQueriesData<Employee>({ queryKey: ["employee"] }, (e) => (e ? swap(e) : e));
};

/** Every change goes through here, so each list that shows it is read again. */
const useChange = <T, R>(send: (input: T) => Promise<R>, also: string[] = [], put?: (cache: QueryClient, saved: R, input: T) => void) => {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: send,
    onSuccess: (saved, input) => { put?.(cache, saved, input); return Promise.all(["interviews", "employees", "employee", "job-applicants", "candidate-applications", "candidates", "jobs", "candidate-history", "admin-audit-log", "analytics-funnel", ...also].map((key) => cache.invalidateQueries({ queryKey: [key] }))); },
  });
};
/** The number stands on the person, so every list that carries the person is read again. */
export const useSavePhone = () => useChange(async ({ id, phone }: { id: string; phone: string }) => axiosPatch(`users/candidates/${id}`, { phone }, true), ["talent-pool", "candidate-profile", "job-recommended"], (cache, _saved, input) => putPhone(cache, input));
export const useInvite = () => useChange(async (body: NewInterview) => (await axiosPost("interviews", body, true)) as Interview);
export const useChangeInterview = () => useChange(async ({ id, ...body }: InterviewChange & { id: string }) => (await axiosPatch(`interviews/${id}`, body, true)) as Interview, [], putInterview);
export const useAddContact = () => useChange(async ({ id, ...body }: { id: string; way: Way; reply?: Reply; note?: string }) => (await axiosPost(`interviews/${id}/contacts`, body, true)) as Interview, [], putInterview);
export const useRecordOutcome = () => useChange(async ({ id, ...body }: Outcome & { id: string }) => (await axiosPost(`interviews/${id}/outcome`, body, true)) as Interview, [], putInterview);
export const useHire = () => useChange(async (body: { candidate: string; interview?: string; job?: string; job_title: string; employer_name?: string; started_on: string }) => (await axiosPost("employees", body, true)) as Employee);
export const useAddToRecord = (id: string) => useChange(async (add:
  | { to: "reviews"; body: { on: string; ratings: TraitRating[]; summary: string } }
  | { to: "promotions"; body: { on: string; to: string; reason: string } }
  | { to: "leaving"; body: Leaving }
  | { to: `entries/${string}/corrections`; body: { text: string } }) => (await axiosPost(`employees/${id}/${add.to}`, add.body, true)) as Employee, [], putEmployee);
