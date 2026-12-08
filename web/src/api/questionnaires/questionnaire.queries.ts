import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { setPrivateQueryData } from "../identity/session-cache";
import { questionnaireApi, type SaveAnswersInput } from "./QuestionnaireApi";

export const answersKey = (
  user: string,
  profile: string,
  version: string,
  revision: number | null = null,
) =>
  ["private", user, "answers", profile, version, revision ?? "latest"] as const;
export const historyKey = (user: string, profile: string, version: string) =>
  ["private", user, "answer-history", profile, version] as const;
export function useCurrentQuestionnaire(user: string, enabled: boolean) {
  return useQuery({
    queryKey: ["private", user, "questionnaire", "current"],
    queryFn: ({ signal }) => questionnaireApi.current(user, signal),
    enabled,
  });
}
export function useQuestionnaire(user: string, version: string | null) {
  return useQuery({
    queryKey: ["private", user, "questionnaire", version],
    queryFn: ({ signal }) =>
      questionnaireApi.definition(user, version!, signal),
    enabled: version !== null,
    staleTime: 30_000,
  });
}
export function useQuestionnaireVersions(user: string) {
  return useInfiniteQuery({
    queryKey: ["private", user, "questionnaire-versions"],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) =>
      questionnaireApi.versions(user, pageParam, signal),
    getNextPageParam: (page) => page.next_after,
  });
}
export function useAnswers(
  user: string,
  profile: string,
  version: string,
  revision: number | null,
) {
  return useQuery({
    queryKey: answersKey(user, profile, version, revision),
    queryFn: ({ signal }) =>
      questionnaireApi.answers(user, profile, version, revision, signal),
    // Immutable content still requires a fresh authorization/deletion check.
    staleTime: 0,
  });
}
export function useSaveAnswers(user: string, profile: string, version: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (data: SaveAnswersInput) =>
      questionnaireApi.save(user, profile, version, data),
    onSuccess: (result) => {
      if (
        !setPrivateQueryData(
          client,
          user,
          answersKey(user, profile, version),
          result,
        )
      )
        return;
      void client.invalidateQueries({
        queryKey: historyKey(user, profile, version),
      });
    },
  });
}
export function useAnswerHistory(
  user: string,
  profile: string,
  version: string,
  enabled: boolean,
) {
  return useInfiniteQuery({
    queryKey: historyKey(user, profile, version),
    initialPageParam: null as number | null,
    queryFn: ({ pageParam, signal }) =>
      questionnaireApi.history(user, profile, version, pageParam, signal),
    getNextPageParam: (page) => page.next_before,
    enabled,
  });
}
