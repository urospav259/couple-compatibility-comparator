import hashlib
import json
from datetime import UTC, datetime
from uuid import uuid4

from compatibility_lab.exceptions import DomainError
from compatibility_lab.exports.dataset import (
    DATASET_RECORD,
    AnswersRecord,
    ManifestRecord,
    SourceRecord,
)

MAX_EXPORT_RECORDS = 2000
MAX_EXPORT_BYTES = 2 * 1024 * 1024


def json_line(value: dict[str, object]) -> bytes:
    return (
        json.dumps(value, sort_keys=True, separators=(",", ":"), ensure_ascii=False) + "\n"
    ).encode("utf-8")


def encode_dataset(
    records: list[dict[str, object]], *, include_text: bool, data_revision: int
) -> bytes:
    if len(records) > MAX_EXPORT_RECORDS:
        raise DomainError(413, "export_too_large", "This snapshot exceeds 2,000 records.")
    lines = []
    size = 0
    for record in records:
        checked = DATASET_RECORD.validate_python(record)
        if isinstance(checked, SourceRecord) and checked.text_omitted == include_text:
            raise DomainError(
                503, "export_policy_invalid", "The export could not be prepared safely."
            )
        if (
            isinstance(checked, AnswersRecord)
            and not include_text
            and any(
                answer.model_fields_set & {"self_text", "partner_text", "note"}
                for answer in checked.answers
            )
        ):
            raise DomainError(
                503, "export_policy_invalid", "The export could not be prepared safely."
            )
        line = json_line(checked.model_dump(mode="json", exclude_unset=True))
        size += len(line)
        if size > MAX_EXPORT_BYTES - 2048:
            raise DomainError(
                413,
                "export_too_large",
                "This demo export exceeds 2 MiB. Use the redacted mode or remove old test data.",
            )
        lines.append(line)
    body = b"".join(lines)
    manifest = json_line(
        ManifestRecord(
            export_id=uuid4(),
            generated_at=datetime.now(UTC),
            includes_text=include_text,
            data_revision=data_revision,
            record_count=len(records),
            records_sha256=hashlib.sha256(body).hexdigest(),
        ).model_dump(mode="json")
    )
    return manifest + body
