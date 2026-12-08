from uuid import UUID, uuid4

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from compatibility_lab.compatibility.domain import InputSnapshot
from compatibility_lab.compatibility.models import ComparisonRun, DemoCandidate
from compatibility_lab.identity.domain import Principal
from compatibility_lab.profiles.models import Profile
from compatibility_lab.questionnaires.models import AnswerRevision, AnswerSet


class ComparisonRepository:
    def __init__(self, tx: Session) -> None:
        self.tx = tx

    def candidates(self, after: str | None, limit: int) -> list[DemoCandidate]:
        query = select(DemoCandidate).where(DemoCandidate.enabled).order_by(DemoCandidate.id)
        if after is not None:
            query = query.where(DemoCandidate.id > after)
        return list(self.tx.scalars(query.limit(limit)))

    def candidate(self, candidate_id: str) -> DemoCandidate | None:
        return self.tx.scalar(
            select(DemoCandidate).where(
                DemoCandidate.id == candidate_id,
                DemoCandidate.enabled,
            )
        )

    def inputs(self, owner: Principal, profile_id: UUID, version: str) -> InputSnapshot | None:
        # One SQL snapshot: profile and answer revisions cannot be mixed by concurrent edits.
        row = self.tx.execute(
            select(Profile.revision, Profile.data, AnswerRevision.revision, AnswerRevision.answers)
            .outerjoin(
                AnswerSet,
                (AnswerSet.profile_id == Profile.id) & (AnswerSet.questionnaire_version == version),
            )
            .outerjoin(
                AnswerRevision,
                (AnswerRevision.answer_set_id == AnswerSet.id)
                & (AnswerRevision.revision == AnswerSet.revision),
            )
            .where(
                Profile.id == profile_id,
                Profile.owner_account_id == owner.id,
                Profile.workspace_id == owner.workspace_id,
            )
        ).one_or_none()
        return InputSnapshot(row[0], row[1], row[2] or 0, row[3] or []) if row else None

    def run(self, owner: Principal, run_id: UUID) -> ComparisonRun | None:
        return self.tx.scalar(
            select(ComparisonRun)
            .join(Profile)
            .join(DemoCandidate, DemoCandidate.id == ComparisonRun.candidate_id)
            .where(
                ComparisonRun.id == run_id,
                Profile.owner_account_id == owner.id,
                Profile.workspace_id == owner.workspace_id,
                DemoCandidate.enabled,
            )
        )

    def has_answer_revision(self, profile_id: UUID, version: str, revision: int) -> bool:
        return (
            self.tx.scalar(
                select(AnswerRevision.revision)
                .join(AnswerSet)
                .where(
                    AnswerSet.profile_id == profile_id,
                    AnswerSet.questionnaire_version == version,
                    AnswerRevision.revision == revision,
                )
            )
            is not None
        )

    def by_request(self, profile_id: UUID, request_id: UUID) -> ComparisonRun | None:
        return self.tx.scalar(
            select(ComparisonRun).where(
                ComparisonRun.profile_id == profile_id,
                ComparisonRun.request_id == request_id,
            )
        )

    def create(
        self,
        profile_id: UUID,
        candidate_id: str,
        request_id: UUID,
        request: dict[str, object],
        result: dict[str, object],
    ) -> ComparisonRun:
        run = self.tx.scalar(
            insert(ComparisonRun)
            .values(
                id=uuid4(),
                profile_id=profile_id,
                candidate_id=candidate_id,
                request_id=request_id,
                request=request,
                result=result,
            )
            .on_conflict_do_nothing(index_elements=["profile_id", "request_id"])
            .returning(ComparisonRun)
        )
        if run is None:
            run = self.by_request(profile_id, request_id)
            assert run is not None
        return run
