import { setPrivateQueryData } from "../identity/session-cache";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { profileApi, type ProfileInput, type ProfileData } from "./ProfileApi";

export const profileKey = (userId: string) =>
  ["private", userId, "profile"] as const;
export function useMyProfile(userId: string) {
  return useQuery({
    queryKey: profileKey(userId),
    queryFn: ({ signal }) => profileApi.mine(userId, signal),
    retry: false,
  });
}
export function useSaveProfile(userId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({
      profile,
      data,
    }: {
      profile: ProfileData | null;
      data: ProfileInput;
    }) =>
      profile
        ? profileApi.update(userId, profile.id, {
            ...data,
            expected_revision: profile.revision,
          })
        : profileApi.create(userId, data),
    onSuccess: (result) => {
      setPrivateQueryData(client, userId, profileKey(userId), result);
    },
    retry: false,
  });
}
