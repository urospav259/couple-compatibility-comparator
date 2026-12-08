from dataclasses import dataclass
from uuid import UUID


@dataclass(frozen=True)
class ProfileRecord:
    id: UUID
    revision: int
    data: dict[str, object]
    data_revision: int


class ProfileAlreadyExists(Exception):
    """A concurrent or repeated create reached the owner uniqueness constraint."""
