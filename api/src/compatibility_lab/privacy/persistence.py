from uuid import UUID

from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from compatibility_lab.compatibility.models import ComparisonRun
from compatibility_lab.privacy.schemas import EditionSummary
from compatibility_lab.profiles.models import Profile
from compatibility_lab.questionnaires.models import AnswerRevision, AnswerSet
from compatibility_lab.sources.models import Source, SourceRevision


class PrivacyRepository:
    def __init__(self, tx: Session) -> None:
        self.tx = tx

    def counts(self, profile_id: UUID) -> tuple[int, int, int]:
        sources = (
            self.tx.scalar(
                select(func.count()).select_from(Source).where(Source.profile_id == profile_id)
            )
            or 0
        )
        revisions = (
            self.tx.scalar(
                select(func.count())
                .select_from(SourceRevision)
                .join(Source)
                .where(Source.profile_id == profile_id)
            )
            or 0
        )
        comparisons = (
            self.tx.scalar(
                select(func.count())
                .select_from(ComparisonRun)
                .where(ComparisonRun.profile_id == profile_id)
            )
            or 0
        )
        return sources, revisions, comparisons

    def editions(self, profile_id: UUID) -> list[EditionSummary]:
        answers = self.tx.execute(
            select(
                AnswerSet.questionnaire_version,
                AnswerSet.revision,
                func.count(AnswerRevision.revision),
            )
            .join(AnswerRevision)
            .where(AnswerSet.profile_id == profile_id)
            .group_by(AnswerSet.id)
        ).all()
        version_key = ComparisonRun.result["questionnaire_version"].astext
        comparisons = self.tx.execute(
            select(version_key, func.count())
            .where(ComparisonRun.profile_id == profile_id)
            .group_by(version_key)
        ).all()
        items = {
            version: EditionSummary(
                version=version, current_revision=revision, saved_revisions=count, comparisons=0
            )
            for version, revision, count in answers
        }
        for version, count in comparisons:
            if version not in items:
                items[version] = EditionSummary(
                    version=version, current_revision=0, saved_revisions=0, comparisons=0
                )
            items[version].comparisons = count
        return [items[key] for key in sorted(items)]

    def purge_questionnaire(self, profile_id: UUID, version: str) -> None:
        self.tx.execute(
            delete(ComparisonRun).where(
                ComparisonRun.profile_id == profile_id,
                ComparisonRun.result["questionnaire_version"].astext == version,
            )
        )
        self.tx.execute(
            delete(AnswerSet).where(
                AnswerSet.profile_id == profile_id, AnswerSet.questionnaire_version == version
            )
        )

    def purge_profile(self, profile_id: UUID) -> None:
        self.tx.execute(delete(Profile).where(Profile.id == profile_id))
