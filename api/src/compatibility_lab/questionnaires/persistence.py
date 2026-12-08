from uuid import UUID, uuid4

from sqlalchemy import select, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from compatibility_lab.questionnaires.domain import RevisionRecord, Snapshot, VersionRecord
from compatibility_lab.questionnaires.models import AnswerRevision, AnswerSet, QuestionnaireVersion


class QuestionnaireRepository:
    def __init__(self, tx: Session) -> None:
        self.tx = tx

    def version(self, version: str) -> VersionRecord | None:
        item = self.tx.get(QuestionnaireVersion, version)
        return VersionRecord(item.version, item.definition, item.checksum) if item else None

    def versions(self, after: str | None, limit: int) -> list[VersionRecord]:
        query = select(QuestionnaireVersion).order_by(QuestionnaireVersion.version)
        if after is not None:
            query = query.where(QuestionnaireVersion.version > after)
        return [
            VersionRecord(item.version, item.definition, item.checksum)
            for item in self.tx.scalars(query.limit(limit))
        ]

    def read(self, profile_id: UUID, version: str, revision: int | None = None) -> Snapshot | None:
        query = (
            select(AnswerRevision)
            .join(AnswerSet)
            .where(AnswerSet.profile_id == profile_id, AnswerSet.questionnaire_version == version)
        )
        query = query.where(
            AnswerRevision.revision == (revision if revision else AnswerSet.revision)
        )
        item = self.tx.scalar(query)
        return (
            Snapshot(
                profile_id,
                version,
                item.revision,
                item.answers,
                item.saved_at,
                item.answered_self,
                item.skipped_self,
                item.partner_answered,
            )
            if item
            else None
        )

    def save(
        self,
        profile_id: UUID,
        version: str,
        expected: int,
        answers: list[dict[str, object]],
        progress: tuple[int, int, int],
    ) -> Snapshot | None:
        if expected == 0:
            head = self.tx.scalar(
                insert(AnswerSet)
                .values(
                    id=uuid4(), profile_id=profile_id, questionnaire_version=version, revision=1
                )
                .on_conflict_do_nothing(index_elements=["profile_id", "questionnaire_version"])
                .returning(AnswerSet)
            )
        else:
            head = self.tx.scalar(
                update(AnswerSet)
                .where(
                    AnswerSet.profile_id == profile_id,
                    AnswerSet.questionnaire_version == version,
                    AnswerSet.revision == expected,
                )
                .values(revision=AnswerSet.revision + 1)
                .returning(AnswerSet)
            )
        if head is None:
            return None
        item = AnswerRevision(
            answer_set_id=head.id,
            revision=head.revision,
            answers=answers,
            answered_self=progress[0],
            skipped_self=progress[1],
            partner_answered=progress[2],
        )
        self.tx.add(item)
        self.tx.flush()
        return Snapshot(
            profile_id,
            version,
            item.revision,
            item.answers,
            item.saved_at,
            item.answered_self,
            item.skipped_self,
            item.partner_answered,
        )

    def history(
        self, profile_id: UUID, version: str, before: int | None, limit: int
    ) -> list[RevisionRecord]:
        query = (
            select(
                AnswerRevision.revision,
                AnswerRevision.saved_at,
                AnswerRevision.answered_self,
                AnswerRevision.skipped_self,
                AnswerRevision.partner_answered,
            )
            .join(AnswerSet)
            .where(AnswerSet.profile_id == profile_id, AnswerSet.questionnaire_version == version)
        )
        if before is not None:
            query = query.where(AnswerRevision.revision < before)
        return [
            RevisionRecord(*row)
            for row in self.tx.execute(query.order_by(AnswerRevision.revision.desc()).limit(limit))
        ]
