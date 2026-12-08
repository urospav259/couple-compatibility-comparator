from uuid import UUID

from sqlalchemy.orm import Session, sessionmaker

from compatibility_lab.exceptions import DomainError
from compatibility_lab.identity.domain import BrowserAuth
from compatibility_lab.identity.service import IdentityService
from compatibility_lab.profiles.persistence import ProfileRepository
from compatibility_lab.questionnaires.catalog import validated_definition
from compatibility_lab.questionnaires.persistence import QuestionnaireRepository
from compatibility_lab.questionnaires.rules import (
    answer_progress,
    validate_answers,
)
from compatibility_lab.questionnaires.schemas import (
    Answer,
    AnswersView,
    Progress,
    QuestionnaireView,
    RevisionPage,
    RevisionSummary,
    SaveAnswers,
    VersionPage,
    VersionSummary,
)


class QuestionnaireService:
    def __init__(
        self, sessions: sessionmaker[Session], identity: IdentityService, current_version: str
    ) -> None:
        self.sessions, self.identity, self.current_version = sessions, identity, current_version

    def _authorize(
        self,
        tx: Session,
        browser: BrowserAuth,
        profile_id: UUID | None = None,
        *,
        write: bool = False,
    ) -> QuestionnaireRepository:
        principal = self.identity.authorize(
            tx,
            browser.token,
            browser.csrf,
            write=write,
            expected_account_id=browser.expected_account_id,
        )
        repo = QuestionnaireRepository(tx)
        if (
            profile_id is not None
            and ProfileRepository(tx).owned(principal, profile_id, lock=write) is None
        ):
            raise DomainError(404, "profile_not_found", "This profile is not available.")
        return repo

    def _definition(self, repo: QuestionnaireRepository, version: str) -> QuestionnaireView:
        row = repo.version(version)
        if row is None:
            raise DomainError(
                404, "questionnaire_not_found", "This questionnaire version is not available."
            )
        definition = validated_definition(row)
        return QuestionnaireView(
            definition=definition, checksum=row.checksum, is_current=version == self.current_version
        )

    def definition(self, browser: BrowserAuth, version: str | None = None) -> QuestionnaireView:
        with self.sessions.begin() as tx:
            repo = self._authorize(tx, browser)
            return self._definition(repo, version or self.current_version)

    def versions(self, browser: BrowserAuth, after: str | None, limit: int) -> VersionPage:
        with self.sessions.begin() as tx:
            repo = self._authorize(tx, browser)
            rows = repo.versions(after, limit + 1)
            items = []
            for row in rows[:limit]:
                definition = validated_definition(row)
                items.append(
                    VersionSummary(
                        version=row.version,
                        title=definition.title,
                        question_count=len(definition.questions),
                        is_current=row.version == self.current_version,
                    )
                )
            return VersionPage(
                items=items, next_after=items[-1].version if len(rows) > limit else None
            )

    def read(
        self, browser: BrowserAuth, profile_id: UUID, version: str, revision: int | None = None
    ) -> AnswersView:
        with self.sessions.begin() as tx:
            repo = self._authorize(tx, browser, profile_id)
            definition = self._definition(repo, version).definition
            snapshot = repo.read(profile_id, version, revision)
            if snapshot is None:
                if revision is not None:
                    raise DomainError(
                        404, "revision_not_found", "This saved revision is not available."
                    )
                answers = [Answer(question_key=q.key) for q in definition.questions]
                return AnswersView(
                    profile_id=profile_id,
                    questionnaire_version=version,
                    revision=0,
                    saved_at=None,
                    answers=answers,
                    progress=answer_progress(answers),
                )
            answers = [Answer.model_validate(item) for item in snapshot.answers]
            return AnswersView(
                profile_id=profile_id,
                questionnaire_version=version,
                revision=snapshot.revision,
                saved_at=snapshot.saved_at,
                answers=answers,
                progress=answer_progress(answers),
            )

    def save(
        self, browser: BrowserAuth, profile_id: UUID, version: str, data: SaveAnswers
    ) -> AnswersView:
        with self.sessions.begin() as tx:
            repo = self._authorize(tx, browser, profile_id, write=True)
            definition = self._definition(repo, version).definition
            answers = validate_answers(definition, data.answers)
            progress = answer_progress(answers)
            saved = repo.save(
                profile_id,
                version,
                data.expected_revision,
                [answer.model_dump(mode="json") for answer in answers],
                (progress.answered_self, progress.skipped_self, progress.partner_answered),
            )
            if saved is None:
                raise DomainError(
                    409,
                    "revision_conflict",
                    "These answers changed elsewhere. Reload the latest revision before saving.",
                )
            ProfileRepository(tx).touch_data(profile_id)
            return AnswersView(
                profile_id=profile_id,
                questionnaire_version=version,
                revision=saved.revision,
                answers=answers,
                saved_at=saved.saved_at,
                progress=progress,
            )

    def history(
        self, browser: BrowserAuth, profile_id: UUID, version: str, before: int | None, limit: int
    ) -> RevisionPage:
        with self.sessions.begin() as tx:
            repo = self._authorize(tx, browser, profile_id)
            self._definition(repo, version)
            rows = repo.history(profile_id, version, before, limit + 1)
            items = [
                RevisionSummary(
                    revision=r.revision,
                    saved_at=r.saved_at,
                    progress=Progress(
                        answered_self=r.answered_self,
                        skipped_self=r.skipped_self,
                        partner_answered=r.partner_answered,
                    ),
                )
                for r in rows[:limit]
            ]
            return RevisionPage(
                items=items, next_before=items[-1].revision if len(rows) > limit else None
            )
