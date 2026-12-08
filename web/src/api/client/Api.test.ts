import { Blob as NodeBlob } from "node:buffer";
import axios, { AxiosError, AxiosHeaders } from "axios";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Api } from "./Api";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
describe("download error boundary", () => {
  for (const status of [401, 409])
    it(`decodes the JSON error from a blob response (${status})`, async () => {
      vi.stubGlobal("Blob", NodeBlob);
      const client = axios.create();
      vi.spyOn(axios, "create").mockReturnValue(client);
      const body = new NodeBlob(
        [
          JSON.stringify({
            error: {
              code: status === 401 ? "session_expired" : "data_changed",
              message: "Reload before continuing.",
              request_id: "fixture",
              fields: [],
            },
          }),
        ],
        { type: "application/json" },
      );
      vi.spyOn(client, "request").mockRejectedValue(
        new AxiosError(
          "PRIVATE-RAW-ERROR",
          "ERR_BAD_REQUEST",
          undefined,
          undefined,
          {
            status,
            statusText: "Error",
            headers: {},
            config: { headers: new AxiosHeaders() },
            data: body,
          },
        ),
      );
      const api = new Api(),
        changed = vi.fn();
      api.configureSession(() => "csrf-test-only", changed);
      await expect(api.download("/exports", {}, "first")).rejects.toMatchObject(
        {
          status,
          code: status === 401 ? "session_expired" : "data_changed",
          message: "Reload before continuing.",
        },
      );
      expect(changed).toHaveBeenCalledTimes(status === 401 ? 1 : 0);
    });
  it("does not expose an HTML or otherwise invalid download error body", async () => {
    vi.stubGlobal("Blob", NodeBlob);
    const client = axios.create();
    vi.spyOn(axios, "create").mockReturnValue(client);
    vi.spyOn(client, "request").mockRejectedValue(
      new AxiosError(
        "PRIVATE-RAW-ERROR",
        "ERR_BAD_RESPONSE",
        undefined,
        undefined,
        {
          status: 503,
          statusText: "Error",
          headers: {},
          config: { headers: new AxiosHeaders() },
          data: new NodeBlob(["<html>PRIVATE-RESPONSE</html>"]),
        },
      ),
    );
    await expect(
      new Api().download("/exports", {}, "first"),
    ).rejects.toMatchObject({
      code: "request_failed",
      message: "Unable to reach the service. Please try again.",
    });
  });
});
