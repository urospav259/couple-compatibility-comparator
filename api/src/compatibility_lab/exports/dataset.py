"""Portable JSONL record contract for the future analysis consumer."""

from datetime import datetime
from typing import Annotated, Literal, Self
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, TypeAdapter, model_validator

from compatibility_lab.questionnaires.schemas import Definition
from compatibility_lab.sources.domain import SourceKind
from compatibility_lab.sources.schemas import Provenance, SourceContent


class DatasetModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


class ManifestRecord(DatasetModel):
    type: Literal["manifest"] = "manifest"
    format_version: Literal["compatibility-lab-jsonl-v1"] = "compatibility-lab-jsonl-v1"
    export_id: UUID
    generated_at: datetime
    synthetic_only: Literal[True] = True
    redaction_policy: Literal["synthetic-redacted-v1"] = "synthetic-redacted-v1"
    includes_text: bool
    data_revision: int = Field(ge=1)
    record_count: int = Field(ge=0, le=2000)
    records_sha256: str = Field(pattern=r"^[a-f0-9]{64}$")


class QuestionnaireRecord(DatasetModel):
    type: Literal["questionnaire"]
    version: str
    checksum: str = Field(pattern=r"^[a-f0-9]{64}$")
    definition: Definition


class SourceRecord(DatasetModel):
    type: Literal["source"]
    ref: str = Field(pattern=r"^source-[1-9][0-9]*$")
    kind: SourceKind
    revision: int = Field(ge=1)
    current_revision: int = Field(ge=1)
    provenance: Provenance
    text_omitted: bool
    content: SourceContent | None = None

    @model_validator(mode="after")
    def content_matches_policy(self) -> Self:
        if self.text_omitted and self.content is not None:
            raise ValueError("Redacted sources cannot contain text.")
        if not self.text_omitted and self.content is None:
            raise ValueError("Text-inclusive sources require content.")
        return self


class ExportAnswer(DatasetModel):
    question_key: str
    self_state: Literal["unanswered", "answered", "skipped"]
    self_choice: str | None
    partner_mode: Literal["unanswered", "any", "selected", "text", "skipped"]
    partner_choices: list[str]
    importance: int = Field(ge=0, le=3)
    dealbreaker: bool
    self_text: str | None = None
    partner_text: str | None = None
    note: str | None = None


class AnswersRecord(DatasetModel):
    type: Literal["answers"]
    version: str
    revision: int = Field(ge=1)
    current_revision: int = Field(ge=1)
    answers: list[ExportAnswer]


class ExportDirection(DatasetModel):
    direction: Literal["you_to_candidate", "candidate_to_you"]
    status: Literal["evaluated", "insufficient_data"]
    matched_weight: int = Field(ge=0)
    evaluated_weight: int = Field(ge=0)
    total_weight: int = Field(ge=0)
    alignment: float | None = Field(ge=0, le=1)
    coverage: float | None = Field(ge=0, le=1)


class ComparisonRecord(DatasetModel):
    type: Literal["comparison"]
    ref: str = Field(pattern=r"^comparison-[1-9][0-9]*$")
    rule_version: str
    questionnaire_version: str
    questionnaire_checksum: str = Field(pattern=r"^[a-f0-9]{64}$")
    profile_revision: int = Field(ge=1)
    answers_revision: int = Field(ge=0)
    candidate_id: str
    candidate_revision: int = Field(ge=1)
    directions: list[ExportDirection] = Field(min_length=2, max_length=2)


Record = Annotated[
    ManifestRecord | QuestionnaireRecord | SourceRecord | AnswersRecord | ComparisonRecord,
    Field(discriminator="type"),
]
DATASET_RECORD = TypeAdapter(Record)
