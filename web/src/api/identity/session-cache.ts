import type { SessionData } from "./IdentityApi";
import { sessionKey } from "./identity.keys";
import type {
  QueryClient,
  QueryFilters,
  QueryKey,
} from "@tanstack/react-query";

export async function discardPrivateQueries(
  client: QueryClient,
  keepUserId?: string,
) {
  const filters: QueryFilters = {
    predicate: (query) =>
      query.queryKey[0] === "private" && query.queryKey[1] !== keepUserId,
  };
  await client.cancelQueries(filters);
  client.removeQueries(filters);
}

export function isCurrentAccount(client: QueryClient, userId: string): boolean {
  return client.getQueryData<SessionData>(sessionKey)?.user?.id === userId;
}

export function setPrivateQueryData<Data>(
  client: QueryClient,
  userId: string,
  key: QueryKey,
  data: Data,
): boolean {
  if (
    key[0] !== "private" ||
    key[1] !== userId ||
    !isCurrentAccount(client, userId)
  )
    return false;
  client.setQueryData(key, data);
  return true;
}
