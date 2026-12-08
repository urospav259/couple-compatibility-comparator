from compatibility_lab.exceptions import DomainError
from compatibility_lab.profiles.domain import ProfileRecord


def checked_data_revision(profile: ProfileRecord | None, expected: int) -> ProfileRecord:
    if profile is None:
        raise DomainError(404, "profile_not_found", "This profile is not available.")
    if profile.data_revision != expected:
        raise DomainError(
            409,
            "data_changed",
            "Your saved data changed. Reload the data overview before continuing.",
        )
    return profile
