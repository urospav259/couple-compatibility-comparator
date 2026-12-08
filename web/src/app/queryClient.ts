import { QueryClient } from "@tanstack/react-query";
import { api } from "../api/client/Api";
import { sessionKey } from "../api/identity/identity.keys";
import type { SessionData } from "../api/identity/IdentityApi";

export const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
});
api.configureSession(
  () => queryClient.getQueryData<SessionData>(sessionKey)?.csrf_token,
  () => {
    void queryClient.invalidateQueries({ queryKey: sessionKey });
  },
);
