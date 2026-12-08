import json
from importlib.resources import files

import pytest
from pydantic import ValidationError

from compatibility_lab.questionnaires.rules import (
    AnswerIssue,
    answer_progress,
    definition_checksum,
    validate_answers,
)
from compatibility_lab.questionnaires.schemas import Answer, Definition, SaveAnswers


@pytest.fixture
def definition() -> Definition:
    return Definition.model_validate_json(
        files("compatibility_lab.questionnaires").joinpath("core_v1.json").read_text()
    )


def test_partial_snapshot_is_canonical_without_inventing_answers(definition: Definition) -> None:
    submitted = [
        Answer(
            question_key="children",
            self_state="skipped",
            partner_mode="selected",
            partner_choices=["wants"],
            importance=0,
        )
    ]
    answers = validate_answers(definition, submitted)
    assert len(answers) == 18
    assert answers[0] == submitted[0]
    assert all(a.self_state == "unanswered" for a in answers[1:])
    assert answer_progress(answers).model_dump() == {
        "answered_self": 0,
        "skipped_self": 1,
        "partner_answered": 1,
    }


@pytest.mark.parametrize(
    "data,field",
    [
        ({"question_key": "unknown"}, "question_key"),
        ({"self_state": "answered", "self_choice": "invented"}, "self_choice"),
        ({"self_state": "skipped", "self_choice": "wants"}, "self_state"),
        ({"self_state": "answered", "self_choice": "wants", "self_text": "raw"}, "self_choice"),
        ({"partner_mode": "selected", "partner_choices": []}, "partner_choices"),
        ({"partner_mode": "selected", "partner_choices": ["wants", "wants"]}, "partner_choices"),
        ({"partner_mode": "selected", "partner_choices": ["invented"]}, "partner_choices"),
        ({"partner_mode": "any", "partner_choices": ["wants"]}, "partner_mode"),
        ({"partner_mode": "any", "importance": 3}, "importance"),
        (
            {
                "partner_mode": "selected",
                "partner_choices": ["wants"],
                "importance": 0,
                "dealbreaker": True,
            },
            "dealbreaker",
        ),
        ({"partner_mode": "text", "partner_text": "some text"}, "partner_text"),
    ],
)
def test_invalid_choice_semantics(
    definition: Definition, data: dict[str, object], field: str
) -> None:
    with pytest.raises(AnswerIssue) as caught:
        validate_answers(definition, [Answer.model_validate({"question_key": "children", **data})])
    assert caught.value.index == 0 and caught.value.field == field


def test_duplicate_question_keys_are_rejected(definition: Definition) -> None:
    with pytest.raises(AnswerIssue):
        validate_answers(
            definition, [Answer(question_key="children"), Answer(question_key="children")]
        )


def test_free_text_is_preserved_without_classification(definition: Definition) -> None:
    text = "  I do not agree with the statement someone else quoted.\nContext matters.  "
    answer = Answer(
        question_key="healthy_relationship",
        self_state="answered",
        self_text=text,
        partner_mode="text",
        partner_text="Communicate honestly",
        importance=3,
    )
    saved = validate_answers(definition, [answer])
    assert saved[11].self_text == text
    assert saved[11].self_choice is None and not saved[11].dealbreaker
    with pytest.raises(AnswerIssue):
        validate_answers(definition, [answer.model_copy(update={"dealbreaker": True})])
    with pytest.raises(AnswerIssue):
        validate_answers(definition, [answer.model_copy(update={"self_text": "   "})])


@pytest.mark.parametrize(
    "data",
    [
        {"importance": True},
        {"importance": 4},
        {"dealbreaker": "true"},
        {"self_text": "a" * 1001},
        {"owner_id": "spoof"},
    ],
)
def test_input_bounds_and_exact_types(data: dict[str, object]) -> None:
    with pytest.raises(ValidationError):
        Answer.model_validate({"question_key": "children", **data})
    with pytest.raises(ValidationError):
        SaveAnswers.model_validate({"expected_revision": True, "answers": []})


def test_catalogue_checksum_matches_raw_snapshot(definition: Definition) -> None:
    raw = json.loads(files("compatibility_lab.questionnaires").joinpath("core_v1.json").read_text())
    assert definition_checksum(definition) == definition_checksum(raw)
    raw["questions"][0]["title"] += "Changed"
    assert definition_checksum(definition) != definition_checksum(raw)
