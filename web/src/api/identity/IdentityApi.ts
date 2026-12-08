import { z } from "zod";
import { api, type Api } from "../client/Api";
import type { components } from "../generated/schema";

export type SessionData = components["schemas"]["SessionView"];
export type User = components["schemas"]["UserView"];
export type LoginData = components["schemas"]["LoginInput"];
const sessionSchema = z.object({
  user: z
    .object({
      id: z.uuid(),
      workspace_id: z.uuid(),
      email: z.string(),
      display_name: z.string(),
    })
    .nullable(),
  csrf_token: z.string(),
  expires_at: z.iso.datetime({ offset: true }),
});
export class IdentityApi {
  constructor(private readonly transport: Api) {}
  async session(signal?: AbortSignal): Promise<SessionData> {
    return sessionSchema.parse(
      await this.transport.get<unknown>("/session", signal),
    );
  }
  async login(data: LoginData): Promise<SessionData> {
    return sessionSchema.parse(
      await this.transport.write<unknown>("POST", "/session/login", data),
    );
  }
  async logout(): Promise<SessionData> {
    return sessionSchema.parse(
      await this.transport.write<unknown>("POST", "/session/logout"),
    );
  }
}
export const identityApi = new IdentityApi(api);
