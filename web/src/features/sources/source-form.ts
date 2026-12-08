import { z } from "zod";
import type { SourceData, SourceExample } from "../../api/sources/SourceApi";

export const sourceFormSchema = z
  .object({
    kind: z.enum(["simulated_comment", "survey"]),
    title: z
      .string()
      .min(1)
      .max(120)
      .refine((v) => !!v.trim(), "Enter a title."),
    body: z
      .string()
      .min(1)
      .max(5000)
      .refine((v) => !!v.trim(), "Enter some fictional context."),
    survey_question: z.string().max(300),
    example_id: z.string().nullable(),
  })
  .superRefine((value, ctx) => {
    if (value.kind === "survey" && !value.survey_question.trim())
      ctx.addIssue({
        code: "custom",
        path: ["survey_question"],
        message: "Enter the survey question.",
      });
  });
export type SourceFields = z.infer<typeof sourceFormSchema>;
export function sourceForm(
  source: SourceData | SourceExample | null,
): SourceFields {
  return {
    kind: source?.kind ?? "simulated_comment",
    title: source?.title ?? "",
    body: source?.body ?? "",
    survey_question: source?.survey_question ?? "",
    example_id:
      source && "id" in source && !("profile_id" in source) ? source.id : null,
  };
}
export function contentInput(data: SourceFields) {
  return {
    title: data.title,
    body: data.body,
    survey_question: data.kind === "survey" ? data.survey_question : null,
  };
}
