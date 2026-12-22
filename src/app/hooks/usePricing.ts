import { useQuery } from "@tanstack/react-query";
import { axiosGet } from "../lib/api";
import { isOn } from "../lib/features";

export interface PricingConfig {
  training_price: number;
  certificate_price: number;
}

const fetchPricing = async () => {
  const response = await axiosGet(`settings/pricing`, true);
  return response as PricingConfig;
};

export const usePricing = () => {
  return useQuery({
    queryKey: ["pricing"],
    enabled: isOn("payments"),
    queryFn: fetchPricing,
    retry: false,
  });
};
