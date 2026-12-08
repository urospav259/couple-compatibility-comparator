import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  isCurrentAccount,
  setPrivateQueryData,
} from "../identity/session-cache";
import { overviewKey } from "../privacy/privacy.queries";
import { sourceApi, type SourceInput, type SourceUpdate } from "./SourceApi";

export const sourceKey = (
  user: string,
  id: string,
  revision: number | null = null,
) => ["private", user, "source", id, revision ?? "latest"] as const;
export const sourcesKey = (user: string, profile: string) =>
  ["private", user, "sources", profile] as const;
export function useExamples(user: string) {
  return useQuery({
    queryKey: ["private", user, "source-examples"],
    queryFn: ({ signal }) => sourceApi.examples(user, signal),
    staleTime: Infinity,
  });
}
export function useSources(user: string, profile: string) {
  return useInfiniteQuery({
    queryKey: sourcesKey(user, profile),
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) =>
      sourceApi.page(user, profile, pageParam, signal),
    getNextPageParam: (page) => page.next_after,
  });
}
export function useSource(
  user: string,
  id: string | null,
  revision: number | null,
) {
  return useQuery({
    queryKey: sourceKey(user, id ?? "", revision),
    queryFn: ({ signal }) => sourceApi.read(user, id!, revision, signal),
    enabled: id !== null,
    // A saved revision can be deleted; its cached text is not an access grant.
    staleTime: 0,
    retry: false,
  });
}
export function useSourceHistory(user: string, id: string, enabled: boolean) {
  return useInfiniteQuery({
    queryKey: ["private", user, "source-history", id],
    initialPageParam: null as number | null,
    queryFn: ({ pageParam, signal }) =>
      sourceApi.revisions(user, id, pageParam, signal),
    getNextPageParam: (page) => page.next_before,
    enabled,
  });
}
export function useSaveSource(user: string, profile: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (
      input:
        { id: string; data: SourceUpdate } | { id: null; data: SourceInput },
    ) =>
      input.id === null
        ? sourceApi.create(user, input.data)
        : sourceApi.update(user, input.id, input.data),
    retry: false,
    onSuccess: async (result) => {
      if (
        !setPrivateQueryData(client, user, sourceKey(user, result.id), result)
      )
        return;
      await Promise.all([
        client.invalidateQueries({ queryKey: sourcesKey(user, profile) }),
        client.invalidateQueries({ queryKey: overviewKey(user) }),
        client.invalidateQueries({
          queryKey: ["private", user, "source-history", result.id],
        }),
      ]);
    },
  });
}
export function useDeleteSource(user: string, profile: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { id: string; revision: number }) =>
      sourceApi.delete(user, input.id, input.revision),
    retry: false,
    onSuccess: async (_, input) => {
      if (!isCurrentAccount(client, user)) return;
      await client.cancelQueries({
        queryKey: ["private", user, "source", input.id],
      });
      client.removeQueries({ queryKey: ["private", user, "source", input.id] });
      client.removeQueries({
        queryKey: ["private", user, "source-history", input.id],
      });
      await Promise.all([
        client.invalidateQueries({ queryKey: sourcesKey(user, profile) }),
        client.invalidateQueries({ queryKey: overviewKey(user) }),
      ]);
    },
  });
}
