from uuid import UUID

from pydantic import BaseModel


class EditionSummary(BaseModel):
    version: str
    current_revision: int
    saved_revisions: int
    comparisons: int


class DataOverview(BaseModel):
    profile_id: UUID | None
    data_revision: int | None
    sources: int
    source_revisions: int
    comparisons: int
    editions: list[EditionSummary]
