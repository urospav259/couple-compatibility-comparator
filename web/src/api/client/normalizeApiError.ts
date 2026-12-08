import axios from "axios";
import { z } from "zod";
import { ApiError } from "./ApiError";

const envelope = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    request_id: z.string(),
    fields: z
      .array(
        z.object({
          path: z.array(z.union([z.string(), z.number()])),
          code: z.string(),
        }),
      )
      .default([]),
  }),
});
export function normalizeApiError(error: unknown): unknown {
  if (axios.isCancel(error)) return error;
  if (!axios.isAxiosError(error)) return error;
  const decoded = envelope.safeParse(error.response?.data);
  if (decoded.success) {
    const body = decoded.data.error;
    return new ApiError(
      error.response?.status ?? 0,
      body.code,
      body.message,
      body.request_id,
      body.fields,
    );
  }
  return new ApiError(
    error.response?.status ?? 0,
    "request_failed",
    "Unable to reach the service. Please try again.",
  );
}
