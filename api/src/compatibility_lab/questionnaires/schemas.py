from datetime import datetime
from typing import Literal, Self
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, model_validator

Category = Literal["life_plans", "daily_life", "communication", "leisure", "personal_space"]


class Option(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)
    key: str = Field(pattern=r"^[a-z][a-z0-9_]{0,63}$")
    label: str = Field(min_length=1, max_length=120)


class Question(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)
    key: str = Field(pattern=r"^[a-z][a-z0-9_]{0,63}$")
    category: Category
    kind: Literal["choice", "text"]
    title: str = Field(min_length=1, max_length=200)
    help_text: str = Field(max_length=500)
    options: list[Option] = Field(default_factory=list, max_length=8)

    @model_validator(mode="after")
    def valid_options(self) -> Self:
        if self.kind == "choice" and len(self.options) < 2:
            raise ValueError("Choice questions require at least two options.")
        if self.kind == "text" and self.options:
            raise ValueError("Text questions cannot have options.")
        if len({option.key for option in self.options}) != len(self.options):
            raise ValueError("Option keys must be unique.")
        return self


class Section(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)
    key: Category
    title: str = Field(min_length=1, max_length=100)
    description: str = Field(max_length=300)


class Definition(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)
    version: str = Field(pattern=r"^[a-z][a-z0-9-]{0,63}$")
    title: str = Field(min_length=1, max_length=120)
    introduction: str = Field(max_length=600)
    sections: list[Section] = Field(min_length=1, max_length=5)
    questions: list[Question] = Field(min_length=1, max_length=30)

    @model_validator(mode="after")
    def unique_keys(self) -> Self:
        if len({q.key for q in self.questions}) != len(self.questions):
            raise ValueError("Question keys must be unique.")
        sections = {section.key for section in self.sections}
        if len(sections) != len(self.sections) or {q.category for q in self.questions} != sections:
            raise ValueError("Each section must be unique and contain its questions.")
        return self


class QuestionnaireView(BaseModel):
    definition: Definition
    checksum: str
    is_current: bool


class VersionSummary(BaseModel):
    version: str
    title: str
    question_count: int
    is_current: bool


class Answer(BaseModel):
    model_config = ConfigDict(extra="forbid")
    question_key: str = Field(pattern=r"^[a-z][a-z0-9_]{0,63}$")
    self_state: Literal["unanswered", "answered", "skipped"] = "unanswered"
    self_choice: str | None = Field(default=None, max_length=64)
    self_text: str | None = Field(default=None, max_length=1000)
    partner_mode: Literal["unanswered", "any", "selected", "text", "skipped"] = "unanswered"
    partner_choices: list[str] = Field(default_factory=list, max_length=8)
    partner_text: str | None = Field(default=None, max_length=1000)
    importance: int = Field(default=0, ge=0, le=3, strict=True)
    dealbreaker: bool = Field(default=False, strict=True)
    note: str | None = Field(default=None, max_length=1000)


class SaveAnswers(BaseModel):
    model_config = ConfigDict(extra="forbid")
    expected_revision: int = Field(ge=0, strict=True)
    answers: list[Answer] = Field(max_length=30)


class Progress(BaseModel):
    answered_self: int
    skipped_self: int
    partner_answered: int


class AnswersView(BaseModel):
    profile_id: UUID
    questionnaire_version: str
    revision: int
    saved_at: datetime | None
    answers: list[Answer]
    progress: Progress


class RevisionSummary(BaseModel):
    revision: int
    saved_at: datetime
    progress: Progress


class RevisionPage(BaseModel):
    items: list[RevisionSummary]
    next_before: int | None


class VersionPage(BaseModel):
    items: list[VersionSummary]
    next_after: str | None
