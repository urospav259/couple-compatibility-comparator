from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from compatibility_lab.profiles.schemas import ProfileInput
from compatibility_lab.questionnaires.schemas import Answer, Definition

Eligibility = Literal["eligible", "ineligible", "unknown"]


class CandidateData(BaseModel):
    model_config = ConfigDict(extra="forbid")
    id: str = Field(pattern=r"^[a-z][a-z0-9-]{0,63}$")
    revision: int = Field(ge=1, strict=True)
    description: str = Field(max_length=400)
    questionnaire_version: str
    profile: ProfileInput
    answers: list[Answer] = Field(max_length=30)


class CandidateSummary(BaseModel):
    id: str
    revision: int
    display_name: str
    description: str
    questionnaire_version: str


class CandidatePage(BaseModel):
    items: list[CandidateSummary]
    next_after: str | None


class CandidateView(BaseModel):
    candidate: CandidateData
    definition: Definition


FindingStatus = Literal[
    "match", "difference", "dealbreaker", "unknown", "no_preference", "ignored", "context_only"
]


class Finding(BaseModel):
    source: Literal["profile", "questionnaire"]
    key: str
    category: str
    title: str
    status: FindingStatus
    reason: str
    expected: list[str]
    observed: str | None
    importance: int
    is_dealbreaker: bool


class DirectionResult(BaseModel):
    direction: Literal["you_to_candidate", "candidate_to_you"]
    eligibility: Eligibility
    status: Literal["evaluated", "insufficient_data"]
    matched_weight: int
    evaluated_weight: int
    total_weight: int
    alignment: float | None
    coverage: float | None
    findings: list[Finding]


class ComparisonResult(BaseModel):
    rule_version: str
    questionnaire_version: str
    questionnaire_checksum: str
    profile_id: UUID
    profile_revision: int
    answers_revision: int
    candidate_id: str
    candidate_revision: int
    candidate_name: str
    eligibility: Eligibility
    directions: list[DirectionResult]


class ComparisonView(BaseModel):
    id: UUID
    created_at: datetime
    stale: bool
    result: ComparisonResult


class CreateComparison(BaseModel):
    model_config = ConfigDict(extra="forbid")
    request_id: UUID
    profile_id: UUID
    candidate_id: str = Field(pattern=r"^[a-z][a-z0-9-]{0,63}$")
    questionnaire_version: str = Field(pattern=r"^[a-z][a-z0-9-]{0,63}$")
    expected_candidate_revision: int = Field(ge=1, strict=True)
    expected_profile_revision: int = Field(ge=1, strict=True)
    expected_answers_revision: int = Field(ge=0, strict=True)
