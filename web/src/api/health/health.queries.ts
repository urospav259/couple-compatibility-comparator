import { useQuery } from "@tanstack/react-query";
import { healthApi } from "./HealthApi";

export function useReadiness() {
  return useQuery({
    queryKey: ["system", "readiness"],
    queryFn: ({ signal }) => healthApi.ready(signal),
    retry: false,
    staleTime: 30_000,
  });
}
