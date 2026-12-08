from uuid import UUID

from sqlalchemy.orm import Session, sessionmaker

from compatibility_lab.exceptions import DomainError
from compatibility_lab.identity.domain import BrowserAuth
from compatibility_lab.identity.service import IdentityService
from compatibility_lab.profiles.domain import ProfileAlreadyExists, ProfileRecord
from compatibility_lab.profiles.persistence import ProfileRepository
from compatibility_lab.profiles.schemas import ProfileInput, ProfileUpdate


class ProfileService:
    def __init__(self, sessions: sessionmaker[Session], identity: IdentityService) -> None:
        self.sessions = sessions
        self.identity = identity

    def read(self, browser: BrowserAuth, profile_id: UUID | None = None) -> ProfileRecord | None:
        with self.sessions.begin() as tx:
            user = self.identity.authorize(
                tx, browser.token, expected_account_id=browser.expected_account_id
            )
            found = ProfileRepository(tx).owned(user, profile_id)
            if found is None and profile_id is not None:
                raise DomainError(404, "profile_not_found", "This profile is not available.")
            return found

    def create(self, browser: BrowserAuth, data: ProfileInput) -> ProfileRecord:
        try:
            with self.sessions.begin() as tx:
                user = self.identity.authorize(
                    tx,
                    browser.token,
                    browser.csrf,
                    write=True,
                    expected_account_id=browser.expected_account_id,
                )
                return ProfileRepository(tx).create(user, data.model_dump(mode="json"))
        except ProfileAlreadyExists:
            raise DomainError(
                409, "profile_exists", "You already have a profile. Reload to edit it."
            ) from None

    def update(self, browser: BrowserAuth, profile_id: UUID, data: ProfileUpdate) -> ProfileRecord:
        with self.sessions.begin() as tx:
            user = self.identity.authorize(
                tx,
                browser.token,
                browser.csrf,
                write=True,
                expected_account_id=browser.expected_account_id,
            )
            repo = ProfileRepository(tx)
            if repo.owned(user, profile_id, lock=True) is None:
                raise DomainError(404, "profile_not_found", "This profile is not available.")
            updated = repo.replace(
                user,
                profile_id,
                data.expected_revision,
                data.model_dump(mode="json", exclude={"expected_revision"}),
            )
            if updated is None:
                raise DomainError(
                    409,
                    "revision_conflict",
                    "This profile changed elsewhere. Reload the latest version before saving.",
                )
            return updated
