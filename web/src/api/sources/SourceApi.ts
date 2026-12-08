import { z } from "zod";
import { api, type Api } from "../client/Api";
import type { components } from "../generated/schema";

export type SourceData = components["schemas"]["SourceView"];
export type SourceInput = components["schemas"]["CreateSource"];
export type SourceUpdate = components["schemas"]["UpdateSource"];
export type SourcePage = components["schemas"]["SourcePage"];
export type SourceExample = components["schemas"]["SourceExample"];
export type SourceRevisionPage = components["schemas"]["SourceRevisionPage"];
const kind = z.enum(["simulated_comment", "survey"]);
const content = z.object({
  title: z.string(),
  body: z.string(),
  survey_question: z.string().nullable(),
});
const provenance = z.object({
  method: z.enum(["manual", "example", "manual_edit"]),
  example_id: z.string().nullable(),
  example_version: z.string().nullable(),
  based_on_revision: z.number().int().positive().nullable(),
});
export const sourceSchema = content.extend({
  id: z.uuid(),
  profile_id: z.uuid(),
  kind,
  revision: z.number().int().positive(),
  current_revision: z.number().int().positive(),
  created_at: z.iso.datetime({ offset: true }),
  saved_at: z.iso.datetime({ offset: true }),
  provenance,
});
const pageSchema = z.object({
  items: z.array(
    z.object({
      id: z.uuid(),
      kind,
      title: z.string(),
      revision: z.number().int().positive(),
      saved_at: z.iso.datetime({ offset: true }),
    }),
  ),
  next_after: z.uuid().nullable(),
});
const exampleSchema = content.extend({
  id: z.string(),
  version: z.string(),
  kind,
});
const revisionSchema = z.object({
  items: z.array(
    z.object({
      revision: z.number().int().positive(),
      saved_at: z.iso.datetime({ offset: true }),
      provenance,
    }),
  ),
  next_before: z.number().int().positive().nullable(),
});
export class SourceApi {
  constructor(private readonly transport: Api) {}
  async examples(user: string, signal?: AbortSignal): Promise<SourceExample[]> {
    return z
      .array(exampleSchema)
      .parse(
        await this.transport.get<unknown>("/sources/examples", signal, user),
      );
  }
  async page(
    user: string,
    profile: string,
    after: string | null,
    signal?: AbortSignal,
  ): Promise<SourcePage> {
    return pageSchema.parse(
      await this.transport.get<unknown>(
        `/sources?profile_id=${encodeURIComponent(profile)}&limit=10${after ? `&after=${encodeURIComponent(after)}` : ""}`,
        signal,
        user,
      ),
    );
  }
  async read(
    user: string,
    id: string,
    revision: number | null,
    signal?: AbortSignal,
  ): Promise<SourceData> {
    return sourceSchema.parse(
      await this.transport.get<unknown>(
        `/sources/${encodeURIComponent(id)}${revision ? `?revision=${revision}` : ""}`,
        signal,
        user,
      ),
    );
  }
  async create(user: string, data: SourceInput): Promise<SourceData> {
    return sourceSchema.parse(
      await this.transport.write<unknown>("POST", "/sources", data, user),
    );
  }
  async update(
    user: string,
    id: string,
    data: SourceUpdate,
  ): Promise<SourceData> {
    return sourceSchema.parse(
      await this.transport.write<unknown>(
        "PUT",
        `/sources/${encodeURIComponent(id)}`,
        data,
        user,
      ),
    );
  }
  async delete(user: string, id: string, revision: number): Promise<void> {
    await this.transport.write<void>(
      "DELETE",
      `/sources/${encodeURIComponent(id)}?expected_revision=${revision}`,
      undefined,
      user,
    );
  }
  async revisions(
    user: string,
    id: string,
    before: number | null,
    signal?: AbortSignal,
  ): Promise<SourceRevisionPage> {
    return revisionSchema.parse(
      await this.transport.get<unknown>(
        `/sources/${encodeURIComponent(id)}/revisions?limit=5${before ? `&before=${before}` : ""}`,
        signal,
        user,
      ),
    );
  }
}
export const sourceApi = new SourceApi(api);
