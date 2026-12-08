import { useEffect } from "react";
import { discardPrivateQueries } from "./session-cache";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { identityApi, type LoginData, type SessionData } from "./IdentityApi";

import { sessionKey } from "./identity.keys";
export function useSession() {
  const client = useQueryClient();
  const query = useQuery({
    queryKey: sessionKey,
    queryFn: ({ signal }) => identityApi.session(signal),
    retry: false,
    staleTime: 30_000,
  });
  const userId = query.data?.user?.id;
  useEffect(() => {
    if (query.isSuccess) void discardPrivateQueries(client, userId);
  }, [client, userId, query.isSuccess]);
  return query;
}
export function useSessionMutations() {
  const client = useQueryClient();
  async function acceptSession(data: SessionData) {
    await discardPrivateQueries(client);
    client.setQueryData(sessionKey, data);
  }
  return {
    login: useMutation({
      mutationFn: (data: LoginData) => identityApi.login(data),
      onSuccess: acceptSession,
      retry: false,
    }),
    logout: useMutation({
      mutationFn: () => identityApi.logout(),
      onSuccess: acceptSession,
      retry: false,
    }),
  };
}
