from uuid import UUID

from psycopg.errors import UniqueViolation
from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from compatibility_lab.identity.domain import Principal
from compatibility_lab.profiles.domain import ProfileAlreadyExists, ProfileRecord
from compatibility_lab.profiles.models import Profile


def record(profile: Profile) -> ProfileRecord:
    return ProfileRecord(profile.id, profile.revision, profile.data, profile.data_revision)


class ProfileRepository:
    def __init__(self, tx: Session) -> None:
        self.tx = tx

    def owned(
        self, owner: Principal, profile_id: UUID | None = None, *, lock: bool = False
    ) -> ProfileRecord | None:
        query = select(Profile).where(
            Profile.workspace_id == owner.workspace_id, Profile.owner_account_id == owner.id
        )
        if profile_id is not None:
            query = query.where(Profile.id == profile_id)
        if lock:
            query = query.with_for_update()
        profile = self.tx.scalar(query)
        return record(profile) if profile else None

    def create(self, owner: Principal, data: dict[str, object]) -> ProfileRecord:
        profile = Profile(
            owner_account_id=owner.id, workspace_id=owner.workspace_id, data=data, revision=1
        )
        self.tx.add(profile)
        try:
            self.tx.flush()
        except IntegrityError as exc:
            if (
                isinstance(exc.orig, UniqueViolation)
                and exc.orig.diag.constraint_name == "uq_profiles_owner_account_id"
            ):
                raise ProfileAlreadyExists from None
            raise
        return record(profile)

    def replace(
        self, owner: Principal, profile_id: UUID, revision: int, data: dict[str, object]
    ) -> ProfileRecord | None:
        result = self.tx.scalar(
            update(Profile)
            .where(
                Profile.id == profile_id,
                Profile.owner_account_id == owner.id,
                Profile.workspace_id == owner.workspace_id,
                Profile.revision == revision,
            )
            .values(
                data=data, revision=Profile.revision + 1, data_revision=Profile.data_revision + 1
            )
            .returning(Profile)
        )
        return record(result) if result else None

    def touch_data(self, profile_id: UUID) -> None:
        """Caller holds the profile lock; all private writes share this purge/export token."""
        self.tx.execute(
            update(Profile)
            .where(Profile.id == profile_id)
            .values(data_revision=Profile.data_revision + 1)
        )
