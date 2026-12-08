import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { setPrivateQueryData } from "../identity/session-cache";
import {
  comparisonApi,
  type Comparison,
  type ComparisonInput,
} from "./ComparisonApi";

export const comparisonKey = (user: string, id: string) =>
  ["private", user, "comparison", id] as const;
export function useCandidates(user: string) {
  return useInfiniteQuery({
    queryKey: ["private", user, "candidates"],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) =>
      comparisonApi.candidates(user, pageParam, signal),
    getNextPageParam: (page) => page.next_after,
  });
}
export function useCandidate(user: string, id: string) {
  return useQuery({
    queryKey: ["private", user, "candidate", id],
    queryFn: ({ signal }) => comparisonApi.candidate(user, id, signal),
    enabled: !!id,
    retry: false,
  });
}
export function useCreateComparison(
  user: string,
  onCreated: (value: Comparison) => void,
) {
  const client = useQueryClient();
  const mutation = useMutation({
    mutationKey: ["private", user, "create-comparison"],
    mutationFn: (input: ComparisonInput) => comparisonApi.create(user, input),
    retry: false,
  });
  return {
    ...mutation,
    // Observer callbacks stop when the selecting page unmounts. A late response
    // must neither navigate away from a new page nor repopulate another account.
    mutate: (input: ComparisonInput) =>
      mutation.mutate(input, {
        onSuccess: (value) => {
          if (
            setPrivateQueryData(
              client,
              user,
              comparisonKey(user, value.id),
              value,
            )
          )
            onCreated(value);
        },
      }),
  };
}
export function useComparison(user: string, id: string, enabled: boolean) {
  return useQuery({
    queryKey: comparisonKey(user, id),
    queryFn: ({ signal }) => comparisonApi.read(user, id, signal),
    enabled,
    retry: false,
    staleTime: 0,
  });
}
