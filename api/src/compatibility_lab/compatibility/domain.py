from dataclasses import dataclass


@dataclass(frozen=True)
class InputSnapshot:
    profile_revision: int
    profile_data: dict[str, object]
    answers_revision: int
    answers: list[dict[str, object]]
