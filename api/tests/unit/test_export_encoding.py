import hashlib
import json

import pytest

from compatibility_lab.exceptions import DomainError
from compatibility_lab.exports.encoding import MAX_EXPORT_BYTES, MAX_EXPORT_RECORDS, encode_dataset


def test_jsonl_manifest_hashes_exact_utf8_records_with_explicit_zero_false_and_null() -> None:
    records = [
        {
            "type": "answers",
            "version": "core-v1",
            "revision": 1,
            "current_revision": 1,
            "answers": [
                {
                    "question_key": "healthy_relationship",
                    "self_state": "answered",
                    "self_choice": None,
                    "self_text": "Ćao\n😀",
                    "partner_mode": "unanswered",
                    "partner_choices": [],
                    "importance": 0,
                    "dealbreaker": False,
                }
            ],
        }
    ]
    value = encode_dataset(records, include_text=True, data_revision=7)
    lines = value.splitlines(keepends=True)
    manifest = json.loads(lines[0])
    assert manifest["records_sha256"] == hashlib.sha256(b"".join(lines[1:])).hexdigest()
    assert manifest["record_count"] == 1 and manifest["includes_text"]
    assert manifest["data_revision"] == 7
    assert json.loads(lines[1]) == records[0]
    assert len(value) <= MAX_EXPORT_BYTES


@pytest.mark.parametrize(
    "records",
    [
        [{}] * (MAX_EXPORT_RECORDS + 1),
        [
            {
                "type": "source",
                "ref": "source-1",
                "kind": "simulated_comment",
                "revision": 1,
                "current_revision": 1,
                "provenance": {"method": "manual"},
                "text_omitted": False,
                "content": {"title": "Large", "body": "😀" * 5000},
            }
        ]
        * 120,
    ],
)
def test_export_limits_reject_before_returning_a_partial_download(
    records: list[dict[str, object]],
) -> None:
    with pytest.raises(DomainError) as failure:
        encode_dataset(records, include_text=True, data_revision=1)
    assert failure.value.status == 413 and failure.value.code == "export_too_large"


def test_redacted_dataset_rejects_text_fields_even_when_a_projection_regresses() -> None:
    record = {
        "type": "answers",
        "version": "core-v1",
        "revision": 1,
        "current_revision": 1,
        "answers": [
            {
                "question_key": "children",
                "self_state": "unanswered",
                "self_choice": None,
                "partner_mode": "unanswered",
                "partner_choices": [],
                "importance": 0,
                "dealbreaker": False,
                "note": "PRIVATE-CONTEXT",
            }
        ],
    }
    with pytest.raises(DomainError) as failure:
        encode_dataset([record], include_text=False, data_revision=1)
    assert failure.value.code == "export_policy_invalid"


def test_dataset_contract_rejects_internal_ids_and_unknown_record_shapes() -> None:
    from pydantic import ValidationError

    record = {
        "type": "source",
        "ref": "source-1",
        "kind": "simulated_comment",
        "revision": 1,
        "current_revision": 1,
        "provenance": {"method": "manual"},
        "text_omitted": True,
        "profile_id": "PRIVATE-ID",
    }
    with pytest.raises(ValidationError) as failure:
        encode_dataset([record], include_text=False, data_revision=1)
    assert any(error["type"] == "extra_forbidden" for error in failure.value.errors())
