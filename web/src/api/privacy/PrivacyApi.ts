import { z } from "zod";
import { api, type Api } from "../client/Api";
import type { components } from "../generated/schema";

export type DataOverview = components["schemas"]["DataOverview"];
export type ExportInput = components["schemas"]["ExportRequest"];
const overviewSchema = z.object({
  profile_id: z.uuid().nullable(),
  data_revision: z.number().int().positive().nullable(),
  sources: z.number().int().nonnegative(),
  source_revisions: z.number().int().nonnegative(),
  comparisons: z.number().int().nonnegative(),
  editions: z.array(
    z.object({
      version: z.string(),
      current_revision: z.number().int().nonnegative(),
      saved_revisions: z.number().int().nonnegative(),
      comparisons: z.number().int().nonnegative(),
    }),
  ),
});
export class PrivacyApi {
  constructor(private readonly transport: Api) {}
  async overview(user: string, signal?: AbortSignal): Promise<DataOverview> {
    return overviewSchema.parse(
      await this.transport.get<unknown>("/data", signal, user),
    );
  }
  async export(user: string, data: ExportInput): Promise<Blob> {
    return this.transport.download("/exports", data, user);
  }
  async purge(
    user: string,
    profile: string,
    revision: number,
    version: string | null,
  ): Promise<void> {
    await this.transport.write<void>(
      "DELETE",
      `/data/profiles/${encodeURIComponent(profile)}${version ? `/questionnaires/${encodeURIComponent(version)}` : ""}?expected_data_revision=${revision}`,
      undefined,
      user,
    );
  }
}
export const privacyApi = new PrivacyApi(api);
