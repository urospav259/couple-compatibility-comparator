import { z } from "zod";
import type {
  AnswerData,
  AnswersData,
  Definition,
  Question,
} from "../../api/questionnaires/QuestionnaireApi";

const answerSchema = z.object({
  question_key: z.string(),
  self_state: z.enum(["unanswered", "answered", "skipped"]),
  self_choice: z.string().nullable(),
  self_text: z.string().max(1000).nullable(),
  partner_mode: z.enum(["unanswered", "any", "selected", "text", "skipped"]),
  partner_choices: z.array(z.string()).max(8),
  partner_text: z.string().max(1000).nullable(),
  importance: z.number().int().min(0).max(3),
  dealbreaker: z.boolean(),
  note: z.string().max(1000).nullable(),
});
export type AnswerFields = z.infer<typeof answerSchema>;
export type QuestionnaireFields = { answers: AnswerFields[] };
export type AnswerFieldName = Exclude<keyof AnswerFields, "question_key">;
export function blankAnswer(key: string): AnswerFields {
  return {
    question_key: key,
    self_state: "unanswered",
    self_choice: null,
    self_text: null,
    partner_mode: "unanswered",
    partner_choices: [],
    partner_text: null,
    importance: 0,
    dealbreaker: false,
    note: null,
  };
}
export function toForm(
  definition: Definition,
  saved: AnswersData,
): QuestionnaireFields {
  const byKey = new Map(
    saved.answers.map((answer) => [answer.question_key, answer]),
  );
  return {
    answers: definition.questions.map((q) => ({
      ...blankAnswer(q.key),
      ...byKey.get(q.key),
    })),
  };
}
export function toAnswers(
  fields: QuestionnaireFields,
  definition: Definition,
): AnswerData[] {
  return fields.answers.map((answer, index) => {
    const question = definition.questions[index];
    const criterion =
      answer.partner_mode === "selected" || answer.partner_mode === "text";
    return {
      ...answer,
      self_choice:
        answer.self_state === "answered" && question.kind === "choice"
          ? answer.self_choice
          : null,
      self_text:
        answer.self_state === "answered" && question.kind === "text"
          ? answer.self_text
          : null,
      partner_choices:
        answer.partner_mode === "selected" ? answer.partner_choices : [],
      partner_text: answer.partner_mode === "text" ? answer.partner_text : null,
      importance: criterion ? answer.importance : 0,
      dealbreaker:
        criterion && question.kind === "choice" && answer.importance > 0
          ? answer.dealbreaker
          : false,
      note: answer.note?.trim() ? answer.note : null,
    };
  });
}
export function questionnaireSchema(definition: Definition) {
  return z
    .object({
      answers: z.array(answerSchema).length(definition.questions.length),
    })
    .superRefine((data, ctx) => {
      data.answers.forEach((answer, index) => {
        const question = definition.questions[index];
        const issue = (field: AnswerFieldName, message: string) =>
          ctx.addIssue({
            code: "custom",
            path: ["answers", index, field],
            message,
          });
        if (answer.question_key !== question.key) {
          issue("self_state", "Reload this questionnaire before saving.");
          return;
        }
        if (
          answer.self_state === "answered" &&
          question.kind === "choice" &&
          !question.options?.some((o) => o.key === answer.self_choice)
        )
          issue("self_choice", "Choose your answer.");
        if (
          answer.self_state === "answered" &&
          question.kind === "text" &&
          !answer.self_text?.trim()
        )
          issue("self_text", "Write your answer or skip it.");
        if (
          answer.partner_mode === "selected" &&
          (!answer.partner_choices.length ||
            !answer.partner_choices.every((value) =>
              question.options?.some((o) => o.key === value),
            ))
        )
          issue("partner_choices", "Choose at least one acceptable answer.");
        if (answer.partner_mode === "text" && !answer.partner_text?.trim())
          issue(
            "partner_text",
            "Write an expectation or choose another option.",
          );
        if (
          answer.dealbreaker &&
          (!answer.importance ||
            answer.partner_mode !== "selected" ||
            question.kind !== "choice")
        )
          issue(
            "dealbreaker",
            "A dealbreaker requires a specific criterion with non-zero importance.",
          );
      });
    });
}
export function localProgress(
  answers: readonly AnswerFields[],
  questions: readonly Question[],
) {
  let answered = 0,
    skipped = 0,
    partner = 0;
  answers.forEach((answer, index) => {
    if (
      answer.self_state === "answered" &&
      (questions[index]?.kind === "choice"
        ? answer.self_choice
        : answer.self_text?.trim())
    )
      answered++;
    if (answer.self_state === "skipped") skipped++;
    if (
      answer.partner_mode === "any" ||
      (answer.partner_mode === "selected" && answer.partner_choices.length) ||
      (answer.partner_mode === "text" && answer.partner_text?.trim())
    )
      partner++;
  });
  return { answered, skipped, partner };
}
