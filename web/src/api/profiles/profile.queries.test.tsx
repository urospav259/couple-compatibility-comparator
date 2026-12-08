import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { PropsWithChildren } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { profileApi, type ProfileData } from "./ProfileApi";
import { profileKey, useSaveProfile } from "./profile.queries";
import { sessionKey } from "../identity/identity.keys";

afterEach(() => vi.restoreAllMocks());
describe("profile mutation session isolation", () => {
  it("does not repopulate private state when a save finishes after sign out", async () => {
    const client = new QueryClient();
    client.setQueryData(sessionKey, { user: { id: "first" } });
    let complete: (value: ProfileData) => void = () => {
      throw new Error("Mutation was not started");
    };
    const response = new Promise<ProfileData>((resolve) => {
      complete = resolve;
    });
    vi.spyOn(profileApi, "create").mockReturnValue(response);
    const wrapper = ({ children }: PropsWithChildren) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    const hook = renderHook(() => useSaveProfile("first"), { wrapper });
    act(() =>
      hook.result.current.mutate({
        profile: null,
        data: { display_name: "First" },
      }),
    );
    await waitFor(() => expect(hook.result.current.isPending).toBe(true));
    client.setQueryData(sessionKey, { user: null });
    await act(async () =>
      complete({ id: "profile-id", revision: 1, display_name: "First" }),
    );
    await waitFor(() => expect(hook.result.current.isSuccess).toBe(true));
    expect(client.getQueryData(profileKey("first"))).toBeUndefined();
    hook.unmount();
    client.clear();
  });
});
