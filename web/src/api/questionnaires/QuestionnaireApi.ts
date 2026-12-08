import { z } from "zod";
import { api, type Api } from "../client/Api";
import type { components } from "../generated/schema";

export type QuestionnaireData = components["schemas"]["QuestionnaireView"];
export type Definition = components["schemas"]["Definition"];
export type Question = components["schemas"]["Question"];
export type AnswersData = components["schemas"]["AnswersView"];
export type AnswerData = components["schemas"]["Answer"];
export type SaveAnswersInput = components["schemas"]["SaveAnswers"];
export type VersionPage = components["schemas"]["VersionPage"];
export type RevisionPage = components["schemas"]["RevisionPage"];
const categories = z.enum([
  "life_plans",
  "daily_life",
  "communication",
  "leisure",
  "personal_space",
]);
const option = z.object({ key: z.string(), label: z.string() });
export const questionnaireDefinitionSchema = z.object({
  version: z.string(),
  title: z.string(),
  introduction: z.string(),
  sections: z.array(
    z.object({ key: categories, title: z.string(), description: z.string() }),
  ),
  questions: z.array(
    z.object({
      key: z.string(),
      category: categories,
      kind: z.enum(["choice", "text"]),
      title: z.string(),
      help_text: z.string(),
      options: z.array(option),
    }),
  ),
});
const questionnaire = z.object({
  definition: questionnaireDefinitionSchema,
  checksum: z.string(),
  is_current: z.boolean(),
});
const progress = z.object({
  answered_self: z.number().int().nonnegative(),
  skipped_self: z.number().int().nonnegative(),
  partner_answered: z.number().int().nonnegative(),
});
export const answerSchema = z.object({
  question_key: z.string(),
  self_state: z.enum(["unanswered", "answered", "skipped"]),
  self_choice: z.string().nullable(),
  self_text: z.string().nullable(),
  partner_mode: z.enum(["unanswered", "any", "selected", "text", "skipped"]),
  partner_choices: z.array(z.string()),
  partner_text: z.string().nullable(),
  importance: z.number().int().min(0).max(3),
  dealbreaker: z.boolean(),
  note: z.string().nullable(),
});
const answers = z.object({
  profile_id: z.uuid(),
  questionnaire_version: z.string(),
  revision: z.number().int().nonnegative(),
  saved_at: z.iso.datetime({ offset: true }).nullable(),
  answers: z.array(answerSchema),
  progress,
});
const versionPage = z.object({
  items: z.array(
    z.object({
      version: z.string(),
      title: z.string(),
      question_count: z.number().int(),
      is_current: z.boolean(),
    }),
  ),
  next_after: z.string().nullable(),
});
const revisionPage = z.object({
  items: z.array(
    z.object({
      revision: z.number().int().positive(),
      saved_at: z.iso.datetime({ offset: true }),
      progress,
    }),
  ),
  next_before: z.number().nullable(),
});
const path = (version: string, profileId: string) =>
  `/questionnaires/${encodeURIComponent(version)}/profiles/${encodeURIComponent(profileId)}`;
export class QuestionnaireApi {
  constructor(private readonly transport: Api) {}
  async current(
    user: string,
    signal?: AbortSignal,
  ): Promise<QuestionnaireData> {
    return questionnaire.parse(
      await this.transport.get<unknown>(
        "/questionnaires/current",
        signal,
        user,
      ),
    );
  }
  async definition(
    user: string,
    version: string,
    signal?: AbortSignal,
  ): Promise<QuestionnaireData> {
    return questionnaire.parse(
      await this.transport.get<unknown>(
        `/questionnaires/${encodeURIComponent(version)}`,
        signal,
        user,
      ),
    );
  }
  async versions(
    user: string,
    after: string | null,
    signal?: AbortSignal,
  ): Promise<VersionPage> {
    return versionPage.parse(
      await this.transport.get<unknown>(
        `/questionnaires/versions?limit=10${after ? `&after=${encodeURIComponent(after)}` : ""}`,
        signal,
        user,
      ),
    );
  }
  async answers(
    user: string,
    profile: string,
    version: string,
    revision: number | null,
    signal?: AbortSignal,
  ): Promise<AnswersData> {
    return answers.parse(
      await this.transport.get<unknown>(
        `${path(version, profile)}/answers${revision ? `?revision=${revision}` : ""}`,
        signal,
        user,
      ),
    );
  }
  async save(
    user: string,
    profile: string,
    version: string,
    data: SaveAnswersInput,
  ): Promise<AnswersData> {
    return answers.parse(
      await this.transport.write<unknown>(
        "PUT",
        `${path(version, profile)}/answers`,
        data,
        user,
      ),
    );
  }
  async history(
    user: string,
    profile: string,
    version: string,
    before: number | null,
    signal?: AbortSignal,
  ): Promise<RevisionPage> {
    return revisionPage.parse(
      await this.transport.get<unknown>(
        `${path(version, profile)}/revisions?limit=5${before ? `&before=${before}` : ""}`,
        signal,
        user,
      ),
    );
  }
}
export const questionnaireApi = new QuestionnaireApi(api);
