import { describe, expect, it } from "vitest";
import raw from "../../../../api/src/compatibility_lab/questionnaires/core_v1.json";
import { questionnaireDefinitionSchema } from "../../api/questionnaires/QuestionnaireApi";
import {
  blankAnswer,
  localProgress,
  questionnaireSchema,
  toAnswers,
} from "./answer-form";

// Fixture is parsed through its declared contract, not used to generate production UI.
const definition = questionnaireDefinitionSchema.parse(raw);
const initial = () => ({
  answers: definition.questions.map((q) => blankAnswer(q.key)),
});
describe("questionnaire form semantics", () => {
  it("preserves zero importance and skipped/no-preference states", () => {
    const fields = initial();
    fields.answers[0] = {
      ...fields.answers[0],
      self_state: "skipped",
      partner_mode: "selected",
      partner_choices: ["wants"],
      importance: 0,
    };
    expect(questionnaireSchema(definition).safeParse(fields).success).toBe(
      true,
    );
    expect(toAnswers(fields, definition)[0]).toMatchObject({
      self_state: "skipped",
      importance: 0,
      partner_mode: "selected",
    });
    expect(localProgress(fields.answers, definition.questions)).toEqual({
      answered: 0,
      skipped: 1,
      partner: 1,
    });
  });
  it("does not reinterpret or trim meaningful free text", () => {
    const fields = initial();
    fields.answers[11] = {
      ...fields.answers[11],
      self_state: "answered",
      self_text: "  An explicit negation.\nMy words.  ",
    };
    expect(toAnswers(fields, definition)[11].self_text).toBe(
      "  An explicit negation.\nMy words.  ",
    );
  });
  it("requires text for an answered free-response question", () => {
    const fields = initial();
    fields.answers[11].self_state = "answered";
    expect(questionnaireSchema(definition).safeParse(fields).success).toBe(
      false,
    );
  });
  it("rejects a selected partner preference without choices", () => {
    const fields = initial();
    fields.answers[0].partner_mode = "selected";
    expect(questionnaireSchema(definition).safeParse(fields).success).toBe(
      false,
    );
  });
});
