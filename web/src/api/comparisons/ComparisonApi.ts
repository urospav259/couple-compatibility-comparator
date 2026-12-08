import { z } from "zod";
import { api, type Api } from "../client/Api";
import type { components } from "../generated/schema";
import { profileSchema } from "../profiles/ProfileApi";
import {
  answerSchema,
  questionnaireDefinitionSchema,
} from "../questionnaires/QuestionnaireApi";

export type Comparison = components["schemas"]["ComparisonView"];
export type ComparisonInput = components["schemas"]["CreateComparison"];
export type Direction = components["schemas"]["DirectionResult"];
export type Finding = components["schemas"]["Finding"];
export type Candidate = components["schemas"]["CandidateView"];
export type CandidatePage = components["schemas"]["CandidatePage"];
const eligible = z.enum(["eligible", "ineligible", "unknown"]);
export const findingSchema = z.object({
  source: z.enum(["profile", "questionnaire"]),
  key: z.string(),
  category: z.string(),
  title: z.string(),
  status: z.enum([
    "match",
    "difference",
    "dealbreaker",
    "unknown",
    "no_preference",
    "ignored",
    "context_only",
  ]),
  reason: z.string(),
  expected: z.array(z.string()),
  observed: z.string().nullable(),
  importance: z.number().int().min(0).max(3),
  is_dealbreaker: z.boolean(),
});
export const comparisonSchema = z.object({
  id: z.uuid(),
  created_at: z.iso.datetime({ offset: true }),
  stale: z.boolean(),
  result: z.object({
    rule_version: z.string(),
    questionnaire_version: z.string(),
    questionnaire_checksum: z.string(),
    profile_id: z.uuid(),
    profile_revision: z.number().int().positive(),
    answers_revision: z.number().int().nonnegative(),
    candidate_id: z.string(),
    candidate_revision: z.number().int().positive(),
    candidate_name: z.string(),
    eligibility: eligible,
    directions: z
      .array(
        z.object({
          direction: z.enum(["you_to_candidate", "candidate_to_you"]),
          eligibility: eligible,
          status: z.enum(["evaluated", "insufficient_data"]),
          matched_weight: z.number().int().nonnegative(),
          evaluated_weight: z.number().int().nonnegative(),
          total_weight: z.number().int().nonnegative(),
          alignment: z.number().min(0).max(1).nullable(),
          coverage: z.number().min(0).max(1).nullable(),
          findings: z.array(findingSchema),
        }),
      )
      .length(2),
  }),
});
const candidateSummary = z.object({
  id: z.string(),
  revision: z.number().int().positive(),
  display_name: z.string(),
  description: z.string(),
  questionnaire_version: z.string(),
});
const candidatePage = z.object({
  items: z.array(candidateSummary),
  next_after: z.string().nullable(),
});
const candidateView = z.object({
  candidate: z.object({
    id: z.string(),
    revision: z.number().int().positive(),
    description: z.string(),
    questionnaire_version: z.string(),
    profile: profileSchema.omit({ id: true, revision: true }),
    answers: z.array(answerSchema),
  }),
  definition: questionnaireDefinitionSchema,
});
export class ComparisonApi {
  constructor(private readonly transport: Api) {}
  async candidates(
    user: string,
    after: string | null,
    signal?: AbortSignal,
  ): Promise<CandidatePage> {
    return candidatePage.parse(
      await this.transport.get<unknown>(
        `/comparisons/candidates?limit=10${after ? `&after=${encodeURIComponent(after)}` : ""}`,
        signal,
        user,
      ),
    );
  }
  async candidate(
    user: string,
    id: string,
    signal?: AbortSignal,
  ): Promise<Candidate> {
    return candidateView.parse(
      await this.transport.get<unknown>(
        `/comparisons/candidates/${encodeURIComponent(id)}`,
        signal,
        user,
      ),
    );
  }
  async create(user: string, input: ComparisonInput): Promise<Comparison> {
    return comparisonSchema.parse(
      await this.transport.write<unknown>("POST", "/comparisons", input, user),
    );
  }
  async read(
    user: string,
    id: string,
    signal?: AbortSignal,
  ): Promise<Comparison> {
    return comparisonSchema.parse(
      await this.transport.get<unknown>(
        `/comparisons/${encodeURIComponent(id)}`,
        signal,
        user,
      ),
    );
  }
}
export const comparisonApi = new ComparisonApi(api);
