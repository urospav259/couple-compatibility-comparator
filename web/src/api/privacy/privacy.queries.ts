import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isCurrentAccount } from "../identity/session-cache";
import { privacyApi, type ExportInput } from "./PrivacyApi";

export const overviewKey = (user: string) =>
  ["private", user, "data-overview"] as const;
export function useDataOverview(user: string) {
  return useQuery({
    queryKey: overviewKey(user),
    queryFn: ({ signal }) => privacyApi.overview(user, signal),
    staleTime: 0,
    retry: false,
  });
}
export function useExport(user: string) {
  return useMutation({
    mutationFn: (input: ExportInput) => privacyApi.export(user, input),
    retry: false,
  });
}
export function usePurge(user: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      profile: string;
      revision: number;
      version: string | null;
    }) => privacyApi.purge(user, input.profile, input.revision, input.version),
    retry: false,
    onSuccess: async () => {
      if (!isCurrentAccount(client, user)) return;
      const queryKey = ["private", user];
      await client.cancelQueries({ queryKey });
      if (!isCurrentAccount(client, user)) return;
      await client.resetQueries({ queryKey });
      client.removeQueries({ queryKey, type: "inactive" });
    },
  });
}
