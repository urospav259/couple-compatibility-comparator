from importlib.resources import files

import pytest
from pydantic import TypeAdapter

from compatibility_lab.compatibility.rules import compare_direction, eligibility
from compatibility_lab.compatibility.ruleset import SUPPORTED_CHECKSUM
from compatibility_lab.compatibility.schemas import CandidateData
from compatibility_lab.profiles.schemas import PartnerPreferences, ProfileInput
from compatibility_lab.questionnaires.rules import definition_checksum, validate_answers
from compatibility_lab.questionnaires.schemas import Answer, Definition


def definition() -> Definition:
    return Definition.model_validate_json(
        files("compatibility_lab.questionnaires").joinpath("core_v1.json").read_text()
    )


def person(**kwargs: object) -> ProfileInput:
    return ProfileInput.model_validate(
        {
            "display_name": "Synthetic adult",
            "age": 29,
            "preferences": {"age_mode": "any", "gender_mode": "any", "intent_mode": "any"},
            **kwargs,
        }
    )


def criterion(key: str = "children", weight: int = 3, **kwargs: object) -> Answer:
    return Answer.model_validate(
        {
            "question_key": key,
            "partner_mode": "selected",
            "partner_choices": ["wants"],
            "importance": weight,
            **kwargs,
        }
    )


def test_published_rule_and_fixtures_are_valid() -> None:
    spec = definition()
    assert definition_checksum(spec) == SUPPORTED_CHECKSUM
    candidates = TypeAdapter(list[CandidateData]).validate_json(
        files("compatibility_lab.compatibility").joinpath("candidates_v1.json").read_text()
    )
    assert len(candidates) == 3
    for c in candidates:
        assert c.questionnaire_version == spec.version
        validate_answers(spec, c.answers)


def test_asymmetric_expectations_not_similarity() -> None:
    a = Answer(
        question_key="children",
        self_state="answered",
        self_choice="wants",
        partner_mode="selected",
        partner_choices=["does_not_want"],
        importance=3,
    )
    b = Answer(
        question_key="children",
        self_state="answered",
        self_choice="does_not_want",
        partner_mode="selected",
        partner_choices=["does_not_want"],
        importance=1,
    )
    forward = compare_direction("you_to_candidate", definition(), person(), person(), [a], [b])
    reverse = compare_direction("candidate_to_you", definition(), person(), person(), [b], [a])
    assert forward.alignment == 1 and reverse.alignment == 0
    assert forward.coverage == reverse.coverage == 1
    assert forward.eligibility == reverse.eligibility == "eligible"


def test_weights_coverage_and_dealbreaker_are_independent() -> None:
    own = [
        criterion(dealbreaker=True),
        criterion("relationship_pace", weight=1, partner_choices=["slow"]),
        criterion("location", weight=2, partner_choices=["settled"]),
    ]
    # Runtime input validation is tested separately; this case exercises the weighted counts.
    target = [
        Answer(question_key="children", self_state="answered", self_choice="does_not_want"),
        Answer(question_key="relationship_pace", self_state="answered", self_choice="slow"),
    ]
    result = compare_direction("you_to_candidate", definition(), person(), person(), own, target)
    assert (result.matched_weight, result.evaluated_weight, result.total_weight) == (1, 4, 6)
    assert result.alignment == 0.25 and result.coverage == round(4 / 6, 6)
    assert result.eligibility == "ineligible"
    assert next(f for f in result.findings if f.key == "children").status == "dealbreaker"


@pytest.mark.parametrize("state", ["unanswered", "skipped"])
def test_missing_answers_are_unknown_not_failed_matches(state: str) -> None:
    answer = Answer.model_validate({"question_key": "children", "self_state": state})
    result = compare_direction(
        "you_to_candidate",
        definition(),
        person(),
        person(),
        [criterion(dealbreaker=True)],
        [answer],
    )
    assert result.eligibility == "unknown" and result.status == "insufficient_data"
    assert result.alignment is None and result.coverage == 0


def test_any_zero_text_and_skipped_are_distinct_without_fake_scores() -> None:
    own = [
        criterion(weight=0),
        Answer(question_key="smoking", partner_mode="any"),
        Answer(question_key="alcohol", partner_mode="skipped"),
        Answer(
            question_key="healthy_relationship",
            partner_mode="text",
            partner_text="Context only",
            importance=3,
        ),
    ]
    result = compare_direction("you_to_candidate", definition(), person(), person(), own, [])
    statuses = {f.key: f.status for f in result.findings}
    assert [statuses[k] for k in ["children", "smoking", "alcohol", "healthy_relationship"]] == [
        "ignored",
        "no_preference",
        "unknown",
        "context_only",
    ]
    assert result.total_weight == 0 and result.coverage is None and result.alignment is None


def test_profile_boundaries_respect_unknown_withheld_and_age_edges() -> None:
    owner = person(
        preferences=PartnerPreferences(
            age_mode="range",
            age_min=29,
            age_max=35,
            gender_mode="selected",
            genders=["man"],
            intent_mode="any",
        )
    )
    inside = person(age=29, gender="man", orientation="Never a matching proxy")
    result = compare_direction("you_to_candidate", definition(), owner, inside, [], [])
    assert result.eligibility == "eligible"
    outside = person(age=36, gender="man")
    assert (
        compare_direction("you_to_candidate", definition(), owner, outside, [], []).eligibility
        == "ineligible"
    )
    withheld = person(age=None, gender=None, withheld_fields=["age", "gender"])
    assert (
        compare_direction("you_to_candidate", definition(), owner, withheld, [], []).eligibility
        == "unknown"
    )
    assert (
        compare_direction(
            "you_to_candidate", definition(), person(preferences={}), inside, [], []
        ).eligibility
        == "unknown"
    )


def test_ineligible_takes_priority_over_unknown() -> None:
    assert eligibility(["unknown", "ineligible", "eligible"]) == "ineligible"
