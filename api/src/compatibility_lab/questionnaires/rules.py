import hashlib
import json

from compatibility_lab.questionnaires.schemas import Answer, Definition, Progress


class AnswerIssue(Exception):
    def __init__(self, index: int, field: str, code: str) -> None:
        super().__init__(code)
        self.index, self.field, self.code = index, field, code


def definition_checksum(definition: Definition | dict[str, object]) -> str:
    data = json.dumps(
        (
            definition.model_dump(mode="json", exclude_unset=True)
            if isinstance(definition, Definition)
            else definition
        ),
        sort_keys=True,
        separators=(",", ":"),
    )
    return hashlib.sha256(data.encode()).hexdigest()


def validate_answers(definition: Definition, submitted: list[Answer]) -> list[Answer]:
    questions = {q.key: q for q in definition.questions}
    indexed: dict[str, Answer] = {}
    for index, answer in enumerate(submitted):
        question = questions.get(answer.question_key)
        if question is None:
            raise AnswerIssue(index, "question_key", "unknown_question")
        if answer.question_key in indexed:
            raise AnswerIssue(index, "question_key", "duplicate_question")
        valid = {option.key for option in question.options}
        if answer.self_state != "answered":
            if answer.self_choice is not None or answer.self_text is not None:
                raise AnswerIssue(index, "self_state", "unexpected_self_value")
        elif question.kind == "choice":
            if answer.self_choice not in valid or answer.self_text is not None:
                raise AnswerIssue(index, "self_choice", "invalid_choice")
        elif answer.self_choice is not None or not answer.self_text or not answer.self_text.strip():
            raise AnswerIssue(index, "self_text", "text_required")
        if answer.partner_mode == "selected":
            if (
                question.kind != "choice"
                or not answer.partner_choices
                or answer.partner_text is not None
            ):
                raise AnswerIssue(index, "partner_choices", "choices_required")
            if not set(answer.partner_choices) <= valid or len(set(answer.partner_choices)) != len(
                answer.partner_choices
            ):
                raise AnswerIssue(index, "partner_choices", "invalid_choices")
        elif answer.partner_mode == "text":
            if (
                question.kind != "text"
                or answer.partner_choices
                or not answer.partner_text
                or not answer.partner_text.strip()
            ):
                raise AnswerIssue(index, "partner_text", "text_required")
        elif answer.partner_choices or answer.partner_text is not None:
            raise AnswerIssue(index, "partner_mode", "unexpected_partner_value")
        if answer.partner_mode not in {"selected", "text"} and (
            answer.importance != 0 or answer.dealbreaker
        ):
            raise AnswerIssue(index, "importance", "criterion_required")
        if answer.dealbreaker and (
            question.kind != "choice" or answer.partner_mode != "selected" or answer.importance == 0
        ):
            raise AnswerIssue(index, "dealbreaker", "explicit_criterion_required")
        indexed[answer.question_key] = answer
    # Missing entries explicitly become unanswered in this full-snapshot PUT.
    return [indexed.get(q.key, Answer(question_key=q.key)) for q in definition.questions]


def answer_progress(answers: list[Answer]) -> Progress:
    return Progress(
        answered_self=sum(a.self_state == "answered" for a in answers),
        skipped_self=sum(a.self_state == "skipped" for a in answers),
        partner_answered=sum(a.partner_mode in {"any", "selected", "text"} for a in answers),
    )
