import hashlib
import json
import unicodedata
from importlib.resources import files

from pydantic import TypeAdapter

from compatibility_lab.sources.domain import SourceKind
from compatibility_lab.sources.schemas import SourceContent, SourceExample

MAX_SOURCES = 50
MAX_SOURCE_REVISIONS = 25


def content_fingerprint(kind: SourceKind, content: SourceContent) -> str:
    """Deduplicate equivalent whitespace/Unicode while preserving the stored original."""

    def normalized(value: str | None) -> str | None:
        return " ".join(unicodedata.normalize("NFC", value).split()) if value is not None else None

    value = [kind, normalized(content.body), normalized(content.survey_question)]
    return hashlib.sha256(json.dumps(value, ensure_ascii=False).encode()).hexdigest()


def examples() -> list[SourceExample]:
    return TypeAdapter(list[SourceExample]).validate_json(
        files("compatibility_lab.sources").joinpath("examples_v1.json").read_text(encoding="utf-8")
    )
