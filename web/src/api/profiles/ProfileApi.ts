import { z } from "zod";
import { api, type Api } from "../client/Api";
import type { components } from "../generated/schema";

export type ProfileData = components["schemas"]["ProfileView"];
export type ProfileInput = components["schemas"]["ProfileInput"];
export type ProfileUpdate = components["schemas"]["ProfileUpdate"];
export const genders = [
  "woman",
  "man",
  "non_binary",
  "self_described",
] as const;
export const intents = [
  "long_term",
  "short_term",
  "friendship",
  "exploring",
] as const;
export const profileSchema = z.object({
  id: z.uuid(),
  revision: z.number().int().positive(),
  display_name: z.string(),
  age: z.number().int().nullable(),
  gender: z.enum(genders).nullable(),
  gender_description: z.string().nullable(),
  orientation: z.string().nullable(),
  relationship_intent: z.enum(intents).nullable(),
  withheld_fields: z.array(
    z.enum(["age", "gender", "orientation", "relationship_intent"]),
  ),
  preferences: z.object({
    gender_mode: z.enum(["unknown", "any", "selected"]),
    genders: z.array(z.enum(genders)),
    age_mode: z.enum(["unknown", "any", "range"]),
    age_min: z.number().nullable(),
    age_max: z.number().nullable(),
    intent_mode: z.enum(["unknown", "any", "selected"]),
    intents: z.array(z.enum(intents)),
  }),
});
export class ProfileApi {
  constructor(private readonly transport: Api) {}
  async mine(
    userId: string,
    signal?: AbortSignal,
  ): Promise<ProfileData | null> {
    return profileSchema
      .nullable()
      .parse(await this.transport.get<unknown>("/profiles/me", signal, userId));
  }
  async create(userId: string, data: ProfileInput): Promise<ProfileData> {
    return profileSchema.parse(
      await this.transport.write<unknown>("POST", "/profiles", data, userId),
    );
  }
  async update(
    userId: string,
    id: string,
    data: ProfileUpdate,
  ): Promise<ProfileData> {
    return profileSchema.parse(
      await this.transport.write<unknown>(
        "PUT",
        `/profiles/${id}`,
        data,
        userId,
      ),
    );
  }
}
export const profileApi = new ProfileApi(api);
