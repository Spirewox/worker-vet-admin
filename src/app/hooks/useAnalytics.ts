import { useQuery } from "@tanstack/react-query";
import { axiosGet } from "../lib/api";
import { rangeQuery, type Period } from "../lib/dateRange";
import { isOn } from "../lib/features";

export interface TrendPoint {
  /** The label under the point: a day, a week or a month, by the length of the period. */
  month: string;
  assessments: number;
  passed: number;
  pass_rate: number;
  revenue: number;
}

const fetchTrends = async (period?: Period) => {
  const response = await axiosGet(`analytics/trends?${rangeQuery(period)}`, true);
  if (Array.isArray(response)) return response as TrendPoint[];
  return (response?.data ?? []) as TrendPoint[];
};

export const useTrends = (enabled: boolean, period?: Period) => {
  return useQuery({
    queryKey: ["analytics-trends", period?.from, period?.to],
    enabled: enabled && isOn("analytics"),
    queryFn: () => fetchTrends(period),
    retry: false,
  });
};

export interface FunnelStage {
  stage: string;
  count: number;
}

const fetchFunnel = async (period?: Period) => {
  const response = await axiosGet(`analytics/funnel?${rangeQuery(period)}`, true);
  if (Array.isArray(response)) return response as FunnelStage[];
  return (response?.data ?? []) as FunnelStage[];
};

export const useFunnel = (enabled: boolean, period?: Period) => {
  return useQuery({
    queryKey: ["analytics-funnel", period?.from, period?.to],
    enabled: enabled && isOn("analytics"),
    queryFn: () => fetchFunnel(period),
    retry: false,
  });
};
