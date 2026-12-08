import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { PropsWithChildren } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { sourceApi, sourceSchema, type SourceData } from "./SourceApi";
import { sourceKey, useSaveSource } from "./source.queries";
import { privacyApi } from "../privacy/PrivacyApi";
import { usePurge } from "../privacy/privacy.queries";
import { sessionKey } from "../identity/identity.keys";
import {
  contentInput,
  sourceForm,
  sourceFormSchema,
} from "../../features/sources/source-form";

const saved = sourceSchema.parse({
  id: "be379df2-c3f5-4f49-a015-60cd32b8f4ca",
  profile_id: "56cc1ff4-4b7a-4eca-a0b7-68c30d5f1dca",
  kind: "simulated_comment",
  title: "A synthetic source",
  body: "  Quote\nwith context. 😀  ",
  survey_question: null,
  revision: 1,
  current_revision: 1,
  created_at: "2026-12-07T12:00:00Z",
  saved_at: "2026-12-07T12:00:00Z",
  provenance: {
    method: "manual",
    example_id: null,
    example_version: null,
    based_on_revision: null,
  },
});
afterEach(() => vi.restoreAllMocks());
const wrapperFor = (client: QueryClient) =>
  function Wrapper({ children }: PropsWithChildren) {
    return (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
  };
describe("source drafts and private data lifecycle", () => {
  it("preserves the original text and keeps a survey prompt separate from comments", () => {
    const values = sourceForm(saved);
    expect(contentInput(values).body).toBe(saved.body);
    expect(
      contentInput({
        ...values,
        kind: "simulated_comment",
        survey_question: "Hidden old prompt",
      }).survey_question,
    ).toBeNull();
    expect(
      sourceFormSchema.safeParse({
        ...values,
        kind: "survey",
        survey_question: " ",
      }).success,
    ).toBe(false);
    expect(sourceFormSchema.safeParse({ ...values, body: "\n " }).success).toBe(
      false,
    );
  });
  it("records an example reference without treating it as AI evidence", () => {
    const form = sourceForm({
      id: "weekend-balance",
      version: "examples-v1",
      kind: "simulated_comment",
      title: "Example",
      body: "Synthetic text",
    });
    expect(form.example_id).toBe("weekend-balance");
    expect(sourceForm(saved).example_id).toBeNull();
  });
  it("does not repopulate source data after an account switch during save", async () => {
    const client = new QueryClient();
    client.setQueryData(sessionKey, { user: { id: "first" } });
    let complete: (value: SourceData) => void = () => {
      throw new Error("Not started");
    };
    const response = new Promise<SourceData>((resolve) => {
      complete = resolve;
    });
    vi.spyOn(sourceApi, "create").mockReturnValue(response);
    const hook = renderHook(() => useSaveSource("first", saved.profile_id), {
      wrapper: wrapperFor(client),
    });
    act(() =>
      hook.result.current.mutate({
        id: null,
        data: {
          profile_id: saved.profile_id,
          kind: "simulated_comment",
          title: "New",
          body: "Context",
        },
      }),
    );
    await waitFor(() => expect(hook.result.current.isPending).toBe(true));
    client.setQueryData(sessionKey, { user: { id: "second" } });
    await act(async () => {
      complete(saved);
      await response;
    });
    await waitFor(() => expect(client.isMutating()).toBe(0));
    expect(client.getQueryData(sourceKey("first", saved.id))).toBeUndefined();
    hook.unmount();
    client.clear();
  });
  it("purging clears inactive history and result caches only for the current owner", async () => {
    const client = new QueryClient();
    client.setQueryData(sessionKey, { user: { id: "first" } });
    client.setQueryData(sourceKey("first", saved.id, 1), saved);
    client.setQueryData(["private", "first", "comparison", "old"], {
      private: "snapshot",
    });
    client.setQueryData(["private", "second", "profile"], { private: "other" });
    vi.spyOn(privacyApi, "purge").mockResolvedValue(undefined);
    const hook = renderHook(() => usePurge("first"), {
      wrapper: wrapperFor(client),
    });
    await act(() =>
      hook.result.current.mutateAsync({
        profile: saved.profile_id,
        revision: 1,
        version: null,
      }),
    );
    expect(
      client.getQueryData(sourceKey("first", saved.id, 1)),
    ).toBeUndefined();
    expect(
      client.getQueryData(["private", "first", "comparison", "old"]),
    ).toBeUndefined();
    expect(client.getQueryData(["private", "second", "profile"])).toEqual({
      private: "other",
    });
    expect(client.getQueryData(sessionKey)).toEqual({ user: { id: "first" } });
    hook.unmount();
    client.clear();
  });
});
