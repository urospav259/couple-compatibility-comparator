from datetime import datetime
from typing import Literal, Self
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from compatibility_lab.sources.domain import SourceKind


class SourceContent(BaseModel):
    model_config = ConfigDict(extra="forbid")
    title: str = Field(min_length=1, max_length=120)
    body: str = Field(min_length=1, max_length=5000)
    survey_question: str | None = Field(default=None, min_length=1, max_length=300)

    @field_validator("title", "body", "survey_question")
    @classmethod
    def not_blank(cls, value: str | None) -> str | None:
        if value is not None and not value.strip():
            raise ValueError("Provide text, not only whitespace.")
        return value


class CreateSource(SourceContent):
    profile_id: UUID
    kind: SourceKind
    example_id: str | None = Field(default=None, pattern=r"^[a-z][a-z0-9-]{0,63}$")

    @model_validator(mode="after")
    def prompt_matches_kind(self) -> Self:
        if (self.kind == "survey") != (self.survey_question is not None):
            raise ValueError("Only survey entries require a survey question.")
        return self


class UpdateSource(SourceContent):
    expected_revision: int = Field(ge=1, strict=True)


class SourceExample(SourceContent):
    id: str
    version: str
    kind: SourceKind


class Provenance(BaseModel):
    method: Literal["manual", "example", "manual_edit"]
    example_id: str | None = None
    example_version: str | None = None
    based_on_revision: int | None = None


class SourceView(SourceContent):
    id: UUID
    profile_id: UUID
    kind: SourceKind
    revision: int
    current_revision: int
    created_at: datetime
    saved_at: datetime
    provenance: Provenance


class SourceSummary(BaseModel):
    id: UUID
    kind: SourceKind
    title: str
    revision: int
    saved_at: datetime


class SourcePage(BaseModel):
    items: list[SourceSummary]
    next_after: UUID | None


class SourceRevisionSummary(BaseModel):
    revision: int
    saved_at: datetime
    provenance: Provenance


class SourceRevisionPage(BaseModel):
    items: list[SourceRevisionSummary]
    next_before: int | None
