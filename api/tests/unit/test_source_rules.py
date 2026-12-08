import pytest
from pydantic import ValidationError

from compatibility_lab.sources.rules import content_fingerprint, examples
from compatibility_lab.sources.schemas import CreateSource, SourceContent


def test_deduplication_preserves_text_but_ignores_incidental_whitespace_and_title() -> None:
    original = SourceContent(title="Original", body="  Cafe\u0301\n with friends.  ")
    copy = SourceContent(title="Different title", body="Café with   friends.")
    assert original.body == "  Cafe\u0301\n with friends.  "
    assert content_fingerprint("simulated_comment", original) == content_fingerprint(
        "simulated_comment", copy
    )
    assert content_fingerprint(
        "survey", SourceContent(title="Survey", body=copy.body, survey_question="Why?")
    ) != content_fingerprint("simulated_comment", copy)
    assert content_fingerprint(
        "simulated_comment", SourceContent(title="Upper", body="CAFE")
    ) != content_fingerprint("simulated_comment", SourceContent(title="Lower", body="cafe"))


@pytest.mark.parametrize(
    "data",
    [
        {"title": " ", "body": "text"},
        {"title": "title", "body": "\n\t"},
        {"title": "title", "body": "x" * 5001},
        {"title": "x" * 121, "body": "text"},
        {"title": "title", "body": "text", "survey_question": " "},
    ],
)
def test_text_bounds_and_blank_values(data: dict[str, str]) -> None:
    with pytest.raises(ValidationError):
        SourceContent.model_validate(data)


def test_examples_have_explicit_synthetic_provenance_and_valid_kinds() -> None:
    items = examples()
    assert len(items) == len({item.id for item in items}) == 3
    for item in items:
        data = item.model_dump(exclude={"id", "version"})
        CreateSource.model_validate({**data, "profile_id": "f80dd490-babe-46ae-ab0a-de9f2696a2e6"})
        assert item.version == "examples-v1"
    with pytest.raises(ValidationError):
        CreateSource.model_validate(
            {
                "profile_id": "f80dd490-babe-46ae-ab0a-de9f2696a2e6",
                "kind": "survey",
                "title": "title",
                "body": "answer",
            }
        )
