from dataclasses import dataclass
from datetime import datetime
from uuid import UUID


@dataclass(frozen=True)
class VersionRecord:
    version: str
    definition: dict[str, object]
    checksum: str


@dataclass(frozen=True)
class Snapshot:
    profile_id: UUID
    version: str
    revision: int
    answers: list[dict[str, object]]
    saved_at: datetime
    answered_self: int
    skipped_self: int
    partner_answered: int


@dataclass(frozen=True)
class RevisionRecord:
    revision: int
    saved_at: datetime
    answered_self: int
    skipped_self: int
    partner_answered: int
