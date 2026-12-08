import { z } from "zod";
import type { components } from "../generated/schema";
import { api, type Api } from "../client/Api";

type HealthResponse = components["schemas"]["HealthResponse"];
const healthSchema = z.object({ status: z.literal("ready") });
export class HealthApi {
  constructor(private readonly transport: Api) {}
  async ready(signal?: AbortSignal): Promise<HealthResponse> {
    return healthSchema.parse(
      await this.transport.get<unknown>("/health/ready", signal),
    );
  }
}
export const healthApi = new HealthApi(api);
