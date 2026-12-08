from uuid import UUID

from sqlalchemy.orm import Session, sessionmaker

from compatibility_lab.exceptions import DomainError
from compatibility_lab.identity.domain import BrowserAuth, Principal
from compatibility_lab.identity.service import IdentityService
from compatibility_lab.profiles.persistence import ProfileRepository
from compatibility_lab.sources.domain import DuplicateSource
from compatibility_lab.sources.models import Source, SourceRevision
from compatibility_lab.sources.persistence import SourceRepository
from compatibility_lab.sources.rules import (
    MAX_SOURCE_REVISIONS,
    MAX_SOURCES,
    content_fingerprint,
    examples,
)
from compatibility_lab.sources.schemas import (
    CreateSource,
    Provenance,
    SourceContent,
    SourceExample,
    SourcePage,
    SourceRevisionPage,
    SourceRevisionSummary,
    SourceSummary,
    SourceView,
    UpdateSource,
)


def source_missing() -> DomainError:
    return DomainError(404, "source_not_found", "This source is not available.")


def view(source: Source, revision: SourceRevision) -> SourceView:
    return SourceView(
        id=source.id,
        profile_id=source.profile_id,
        kind=source.kind,
        revision=revision.revision,
        current_revision=source.revision,
        created_at=source.created_at,
        saved_at=revision.saved_at,
        provenance=Provenance.model_validate(revision.provenance),
        **SourceContent.model_validate(revision.data).model_dump(),
    )


class SourceService:
    def __init__(self, sessions: sessionmaker[Session], identity: IdentityService) -> None:
        self.sessions, self.identity = sessions, identity

    def _authorize(self, tx: Session, browser: BrowserAuth, *, write: bool = False) -> Principal:
        return self.identity.authorize(
            tx,
            browser.token,
            browser.csrf,
            write=write,
            expected_account_id=browser.expected_account_id,
        )

    def _owned(
        self, tx: Session, owner: Principal, source_id: UUID, *, write: bool = False
    ) -> Source:
        repo = SourceRepository(tx)
        source = repo.owned(owner, source_id)
        if source is None:
            raise source_missing()
        if write:
            if ProfileRepository(tx).owned(owner, source.profile_id, lock=True) is None:
                raise source_missing()
            # Re-read after the profile lock: a preceding edit/delete may have committed.
            source = repo.owned(owner, source_id)
            if source is None:
                raise source_missing()
        return source

    def examples(self, browser: BrowserAuth) -> list[SourceExample]:
        with self.sessions.begin() as tx:
            self._authorize(tx, browser)
        return examples()

    def page(
        self, browser: BrowserAuth, profile_id: UUID, after: UUID | None, limit: int
    ) -> SourcePage:
        with self.sessions.begin() as tx:
            owner = self._authorize(tx, browser)
            if ProfileRepository(tx).owned(owner, profile_id) is None:
                raise source_missing()
            rows = SourceRepository(tx).page(profile_id, after, limit + 1)
            items = [
                SourceSummary(
                    id=source.id,
                    kind=source.kind,
                    revision=source.revision,
                    title=SourceContent.model_validate(revision.data).title,
                    saved_at=revision.saved_at,
                )
                for source, revision in rows[:limit]
            ]
            return SourcePage(items=items, next_after=items[-1].id if len(rows) > limit else None)

    def read(self, browser: BrowserAuth, source_id: UUID, revision: int | None) -> SourceView:
        with self.sessions.begin() as tx:
            source = self._owned(tx, self._authorize(tx, browser), source_id)
            saved = SourceRepository(tx).snapshot(source.id, revision or source.revision)
            if saved is None:
                raise source_missing()
            return view(source, saved)

    def history(
        self, browser: BrowserAuth, source_id: UUID, before: int | None, limit: int
    ) -> SourceRevisionPage:
        with self.sessions.begin() as tx:
            source = self._owned(tx, self._authorize(tx, browser), source_id)
            rows = SourceRepository(tx).history(source.id, before, limit + 1)
            items = [
                SourceRevisionSummary(
                    revision=row.revision,
                    saved_at=row.saved_at,
                    provenance=Provenance.model_validate(row.provenance),
                )
                for row in rows[:limit]
            ]
            return SourceRevisionPage(
                items=items, next_before=items[-1].revision if len(rows) > limit else None
            )

    def create(self, browser: BrowserAuth, data: CreateSource) -> SourceView:
        try:
            with self.sessions.begin() as tx:
                owner = self._authorize(tx, browser, write=True)
                if ProfileRepository(tx).owned(owner, data.profile_id, lock=True) is None:
                    raise source_missing()
                repo = SourceRepository(tx)
                if repo.count(data.profile_id) >= MAX_SOURCES:
                    raise DomainError(
                        409, "source_limit", "Keep at most 50 sources in this demo profile."
                    )
                content = SourceContent.model_validate(
                    data.model_dump(include={"title", "body", "survey_question"})
                )
                provenance = Provenance(method="manual")
                if data.example_id:
                    example = next(
                        (item for item in examples() if item.id == data.example_id), None
                    )
                    if example is None or example.kind != data.kind:
                        raise DomainError(
                            422,
                            "example_invalid",
                            "Choose an available example for this source kind.",
                        )
                    same = content == SourceContent.model_validate(
                        example.model_dump(include={"title", "body", "survey_question"})
                    )
                    provenance = Provenance(
                        method="example" if same else "manual",
                        example_id=example.id,
                        example_version=example.version,
                    )
                source = Source(
                    profile_id=data.profile_id,
                    kind=data.kind,
                    revision=1,
                    fingerprint=content_fingerprint(data.kind, content),
                )
                saved = repo.save(
                    source, content.model_dump(mode="json"), provenance.model_dump(mode="json")
                )
                ProfileRepository(tx).touch_data(source.profile_id)
                return view(source, saved)
        except DuplicateSource:
            raise DomainError(
                409,
                "source_duplicate",
                "This profile already has an identical source. Review the saved sources.",
            ) from None

    def update(self, browser: BrowserAuth, source_id: UUID, data: UpdateSource) -> SourceView:
        try:
            with self.sessions.begin() as tx:
                source = self._owned(
                    tx, self._authorize(tx, browser, write=True), source_id, write=True
                )
                if source.revision != data.expected_revision:
                    raise DomainError(
                        409,
                        "revision_conflict",
                        "This source changed elsewhere. Reload before saving.",
                    )
                if source.revision >= MAX_SOURCE_REVISIONS:
                    raise DomainError(
                        409,
                        "source_revision_limit",
                        "This demo source has reached its 25 revision limit.",
                    )
                if (source.kind == "survey") != (data.survey_question is not None):
                    raise DomainError(
                        422, "source_invalid", "Only survey entries require a survey question."
                    )
                content = SourceContent.model_validate(
                    data.model_dump(exclude={"expected_revision"})
                )
                previous = SourceRepository(tx).snapshot(source.id, source.revision)
                if previous is None:
                    raise source_missing()
                origin = Provenance.model_validate(previous.provenance)
                provenance = Provenance(
                    method="manual_edit",
                    example_id=origin.example_id,
                    example_version=origin.example_version,
                    based_on_revision=source.revision,
                )
                source.revision += 1
                source.fingerprint = content_fingerprint(source.kind, content)
                saved = SourceRepository(tx).save(
                    source, content.model_dump(mode="json"), provenance.model_dump(mode="json")
                )
                ProfileRepository(tx).touch_data(source.profile_id)
                return view(source, saved)
        except DuplicateSource:
            raise DomainError(
                409,
                "source_duplicate",
                "This profile already has an identical source. Review the saved sources.",
            ) from None

    def delete(self, browser: BrowserAuth, source_id: UUID, expected: int) -> None:
        with self.sessions.begin() as tx:
            source = self._owned(
                tx, self._authorize(tx, browser, write=True), source_id, write=True
            )
            if source.revision != expected:
                raise DomainError(
                    409,
                    "revision_conflict",
                    "This source changed elsewhere. Reload before deleting.",
                )
            SourceRepository(tx).delete(source.id)
            ProfileRepository(tx).touch_data(source.profile_id)
