import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { PropsWithChildren } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Api } from "../client/Api";
import { sessionKey } from "../identity/identity.keys";
import {
  ComparisonApi,
  comparisonApi,
  comparisonSchema,
  type Comparison,
  type ComparisonInput,
} from "./ComparisonApi";
import { comparisonKey, useCreateComparison } from "./comparison.queries";

const input: ComparisonInput = {
  request_id: "f10fddba-7a16-4cb4-a9c0-16973d8f155d",
  profile_id: "56cc1ff4-4b7a-4eca-a0b7-68c30d5f1dca",
  candidate_id: "alex-v1",
  questionnaire_version: "core-v1",
  expected_profile_revision: 1,
  expected_answers_revision: 0,
  expected_candidate_revision: 1,
};
const result: Comparison = {
  id: "a826307b-673c-4909-9994-1ee97bd26ac1",
  created_at: "2026-12-07T12:00:00Z",
  stale: false,
  result: {
    rule_version: "core-rules-v1",
    questionnaire_version: "core-v1",
    questionnaire_checksum: "fixture-checksum",
    profile_id: input.profile_id,
    profile_revision: 1,
    answers_revision: 0,
    candidate_id: "alex-v1",
    candidate_revision: 1,
    candidate_name: "Alex",
    eligibility: "unknown",
    directions: ["you_to_candidate", "candidate_to_you"].map((direction) => ({
      direction:
        direction === "you_to_candidate"
          ? "you_to_candidate"
          : "candidate_to_you",
      eligibility: "unknown",
      status: "insufficient_data",
      matched_weight: 0,
      evaluated_weight: 0,
      total_weight: 0,
      alignment: null,
      coverage: null,
      findings: [],
    })),
  },
};
afterEach(() => vi.restoreAllMocks());

describe("comparison contracts and session lifecycle", () => {
  it("keeps missing metrics null and rejects invented eligibility states", () => {
    expect(
      comparisonSchema.parse(result).result.directions[0].alignment,
    ).toBeNull();
    expect(
      comparisonSchema.safeParse({
        ...result,
        result: { ...result.result, eligibility: "perfect_match" },
      }).success,
    ).toBe(false);
  });
  it("forwards account context and cancellation for result reads", async () => {
    const transport = new Api();
    const get = vi.spyOn(transport, "get").mockResolvedValue(result);
    const controller = new AbortController();
    expect(
      await new ComparisonApi(transport).read(
        "first",
        result.id,
        controller.signal,
      ),
    ).toEqual(result);
    expect(get).toHaveBeenCalledWith(
      `/comparisons/${result.id}`,
      controller.signal,
      "first",
    );
  });
  for (const scenario of ["active", "account switch", "unmount"] as const) {
    it(`handles a late comparison response: ${scenario}`, async () => {
      const client = new QueryClient();
      client.setQueryData(sessionKey, { user: { id: "first" } });
      let complete: (value: Comparison) => void = () => {
        throw new Error("Not started");
      };
      const response = new Promise<Comparison>((resolve) => {
        complete = resolve;
      });
      vi.spyOn(comparisonApi, "create").mockReturnValue(response);
      const onCreated = vi.fn();
      const wrapper = ({ children }: PropsWithChildren) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      );
      const hook = renderHook(() => useCreateComparison("first", onCreated), {
        wrapper,
      });
      act(() => hook.result.current.mutate(input));
      await waitFor(() => expect(hook.result.current.isPending).toBe(true));
      if (scenario === "account switch")
        client.setQueryData(sessionKey, { user: { id: "second" } });
      if (scenario === "unmount") hook.unmount();
      await act(async () => {
        complete(result);
        await response;
      });
      await waitFor(() => expect(client.isMutating()).toBe(0));
      if (scenario === "active") {
        expect(onCreated).toHaveBeenCalledWith(result);
        expect(client.getQueryData(comparisonKey("first", result.id))).toEqual(
          result,
        );
      } else {
        expect(onCreated).not.toHaveBeenCalled();
        expect(
          client.getQueryData(comparisonKey("first", result.id)),
        ).toBeUndefined();
      }
      if (scenario !== "unmount") hook.unmount();
      client.clear();
    });
  }
});
