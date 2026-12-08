from uuid import UUID

from sqlalchemy import Integer, cast, exists, or_, select
from sqlalchemy.orm import Session

from compatibility_lab.compatibility.models import ComparisonRun, DemoCandidate
from compatibility_lab.exports.encoding import MAX_EXPORT_RECORDS
from compatibility_lab.questionnaires.domain import VersionRecord
from compatibility_lab.questionnaires.models import AnswerRevision, AnswerSet, QuestionnaireVersion
from compatibility_lab.sources.models import Source, SourceRevision


class ExportRepository:
    def __init__(self, tx: Session) -> None:
        self.tx = tx

    def sources(self, profile_id: UUID) -> list[tuple[Source, SourceRevision]]:
        query = (
            select(Source, SourceRevision)
            .join(SourceRevision)
            .where(Source.profile_id == profile_id)
            .order_by(Source.id, SourceRevision.revision)
            .limit(MAX_EXPORT_RECORDS + 1)
        )
        return [(source, revision) for source, revision in self.tx.execute(query)]

    def answers(self, profile_id: UUID) -> list[tuple[AnswerSet, AnswerRevision]]:
        query = (
            select(AnswerSet, AnswerRevision)
            .join(AnswerRevision)
            .where(AnswerSet.profile_id == profile_id)
            .order_by(AnswerSet.questionnaire_version, AnswerRevision.revision)
            .limit(MAX_EXPORT_RECORDS + 1)
        )
        return [(head, revision) for head, revision in self.tx.execute(query)]

    def comparisons(self, profile_id: UUID) -> list[ComparisonRun]:
        source_exists = exists(
            select(AnswerRevision.revision)
            .join(AnswerSet)
            .where(
                AnswerSet.profile_id == ComparisonRun.profile_id,
                AnswerSet.questionnaire_version
                == ComparisonRun.result["questionnaire_version"].astext,
                AnswerRevision.revision
                == cast(ComparisonRun.result["answers_revision"].astext, Integer),
            )
        )
        query = (
            select(ComparisonRun)
            .join(DemoCandidate)
            .where(
                ComparisonRun.profile_id == profile_id,
                DemoCandidate.enabled,
                or_(
                    cast(ComparisonRun.result["answers_revision"].astext, Integer) == 0,
                    source_exists,
                ),
            )
            .order_by(ComparisonRun.id)
            .limit(MAX_EXPORT_RECORDS + 1)
        )
        return list(self.tx.scalars(query))

    def definitions(self, versions: set[str]) -> list[VersionRecord]:
        return [
            VersionRecord(row.version, row.definition, row.checksum)
            for row in self.tx.scalars(
                select(QuestionnaireVersion)
                .where(QuestionnaireVersion.version.in_(versions))
                .order_by(QuestionnaireVersion.version)
            )
        ]
