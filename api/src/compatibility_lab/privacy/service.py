from uuid import UUID

from sqlalchemy.orm import Session, sessionmaker

from compatibility_lab.identity.domain import BrowserAuth
from compatibility_lab.identity.service import IdentityService
from compatibility_lab.privacy.persistence import PrivacyRepository
from compatibility_lab.privacy.schemas import DataOverview
from compatibility_lab.profiles.access import checked_data_revision
from compatibility_lab.profiles.persistence import ProfileRepository


class PrivacyService:
    def __init__(self, sessions: sessionmaker[Session], identity: IdentityService) -> None:
        self.sessions, self.identity = sessions, identity

    def overview(self, browser: BrowserAuth) -> DataOverview:
        with self.sessions.begin() as tx:
            owner = self.identity.authorize(
                tx, browser.token, expected_account_id=browser.expected_account_id
            )
            profile = ProfileRepository(tx).owned(owner, lock=True)
            if profile is None:
                return DataOverview(
                    profile_id=None,
                    data_revision=None,
                    sources=0,
                    source_revisions=0,
                    comparisons=0,
                    editions=[],
                )
            repo = PrivacyRepository(tx)
            sources, revisions, comparisons = repo.counts(profile.id)
            return DataOverview(
                profile_id=profile.id,
                data_revision=profile.data_revision,
                sources=sources,
                source_revisions=revisions,
                comparisons=comparisons,
                editions=repo.editions(profile.id),
            )

    def purge(
        self, browser: BrowserAuth, profile_id: UUID, expected: int, version: str | None = None
    ) -> None:
        with self.sessions.begin() as tx:
            owner = self.identity.authorize(
                tx,
                browser.token,
                browser.csrf,
                write=True,
                expected_account_id=browser.expected_account_id,
            )
            profile = checked_data_revision(
                ProfileRepository(tx).owned(owner, profile_id, lock=True), expected
            )
            repo = PrivacyRepository(tx)
            if version is None:
                repo.purge_profile(profile.id)
            else:
                repo.purge_questionnaire(profile.id, version)
                ProfileRepository(tx).touch_data(profile.id)
