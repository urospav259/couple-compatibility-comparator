from uuid import UUID

from psycopg.errors import UniqueViolation
from sqlalchemy import delete, func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from compatibility_lab.identity.domain import Principal
from compatibility_lab.profiles.models import Profile
from compatibility_lab.sources.domain import DuplicateSource
from compatibility_lab.sources.models import Source, SourceRevision


class SourceRepository:
    def __init__(self, tx: Session) -> None:
        self.tx = tx

    def owned(self, owner: Principal, source_id: UUID) -> Source | None:
        return self.tx.scalar(
            select(Source)
            .join(Profile)
            .where(
                Source.id == source_id,
                Profile.owner_account_id == owner.id,
                Profile.workspace_id == owner.workspace_id,
            )
            .execution_options(populate_existing=True)
        )

    def count(self, profile_id: UUID) -> int:
        return (
            self.tx.scalar(
                select(func.count()).select_from(Source).where(Source.profile_id == profile_id)
            )
            or 0
        )

    def page(
        self, profile_id: UUID, after: UUID | None, limit: int
    ) -> list[tuple[Source, SourceRevision]]:
        query = (
            select(Source, SourceRevision)
            .join(
                SourceRevision,
                (Source.id == SourceRevision.source_id)
                & (Source.revision == SourceRevision.revision),
            )
            .where(Source.profile_id == profile_id)
            .order_by(Source.id)
        )
        if after is not None:
            query = query.where(Source.id > after)
        return [(source, revision) for source, revision in self.tx.execute(query.limit(limit))]

    def snapshot(self, source_id: UUID, revision: int) -> SourceRevision | None:
        return self.tx.get(SourceRevision, (source_id, revision))

    def history(self, source_id: UUID, before: int | None, limit: int) -> list[SourceRevision]:
        query = select(SourceRevision).where(SourceRevision.source_id == source_id)
        if before is not None:
            query = query.where(SourceRevision.revision < before)
        return list(self.tx.scalars(query.order_by(SourceRevision.revision.desc()).limit(limit)))

    def save(
        self, source: Source, content: dict[str, object], provenance: dict[str, object]
    ) -> SourceRevision:
        self.tx.add(source)
        try:
            self.tx.flush()
            revision = SourceRevision(
                source_id=source.id, revision=source.revision, data=content, provenance=provenance
            )
            self.tx.add(revision)
            self.tx.flush()
        except IntegrityError as exc:
            if (
                isinstance(exc.orig, UniqueViolation)
                and exc.orig.diag.constraint_name == "uq_sources_profile_id"
            ):
                raise DuplicateSource from None
            raise
        return revision

    def delete(self, source_id: UUID) -> None:
        self.tx.execute(delete(Source).where(Source.id == source_id))
