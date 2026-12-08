import { describe, expect, it, vi } from "vitest";
import { HealthApi } from "./HealthApi";
import { Api } from "../client/Api";

describe("health contract", () => {
  it("rejects unsupported readiness states instead of showing a healthy service", async () => {
    const transport = new Api();
    vi.spyOn(transport, "get").mockResolvedValue({ status: "invented" });
    await expect(new HealthApi(transport).ready()).rejects.toThrow();
  });
});
