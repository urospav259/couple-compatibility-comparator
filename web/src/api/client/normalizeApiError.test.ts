import axios, { AxiosError } from "axios";
import { describe, expect, it } from "vitest";
import { ApiError } from "./ApiError";
import { normalizeApiError } from "./normalizeApiError";

describe("transport error boundary", () => {
  it("keeps cancellation recognizable", () => {
    const error = new axios.CanceledError();
    expect(normalizeApiError(error)).toBe(error);
  });
  it("does not expose raw backend/network messages", () => {
    const normalized = normalizeApiError(new AxiosError("private raw payload"));
    expect(normalized).toBeInstanceOf(ApiError);
    expect((normalized as ApiError).message).not.toContain(
      "private raw payload",
    );
  });
});
