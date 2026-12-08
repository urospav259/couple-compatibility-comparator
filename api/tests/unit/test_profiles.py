import pytest
from pydantic import ValidationError

from compatibility_lab.profiles.schemas import ProfileInput


@pytest.mark.parametrize(
    "payload",
    [
        {"age": 17},
        {"age": True},
        {"age": "22"},
        {"age": 24, "withheld_fields": ["age"]},
        {"gender_description": "Custom but unspecified"},
        {"preferences": {"age_mode": "range", "age_min": 40, "age_max": 20}},
        {"preferences": {"age_mode": "unknown", "age_min": 20}},
        {"preferences": {"gender_mode": "selected", "genders": []}},
        {"preferences": {"gender_mode": "any", "genders": ["woman"]}},
        {"preferences": {"gender_mode": "selected", "genders": ["woman", "woman"]}},
        {"withheld_fields": ["age", "age"]},
        {"unknown_write_key": "ignored?"},
    ],
)
def test_invalid_or_ambiguous_profile_data_is_rejected(payload: dict[str, object]) -> None:
    with pytest.raises(ValidationError):
        ProfileInput.model_validate({"display_name": "Synthetic", **payload})


def test_unknown_withheld_and_unrestricted_are_distinct() -> None:
    unknown = ProfileInput(display_name="Synthetic")
    withheld = ProfileInput(display_name="Synthetic", withheld_fields=["age"])
    unrestricted = ProfileInput.model_validate(
        {"display_name": "Synthetic", "preferences": {"age_mode": "any"}}
    )
    assert unknown.age is None and withheld.age is None
    assert unknown.withheld_fields != withheld.withheld_fields
    assert unknown.preferences.age_mode != unrestricted.preferences.age_mode
