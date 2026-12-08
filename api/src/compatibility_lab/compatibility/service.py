from uuid import UUID

from sqlalchemy.orm import Session, sessionmaker

from compatibility_lab.compatibility.models import ComparisonRun
from compatibility_lab.compatibility.persistence import ComparisonRepository
from compatibility_lab.compatibility.rules import RULE_VERSION, compare_direction, eligibility
from compatibility_lab.compatibility.ruleset import SUPPORTED_CHECKSUM, SUPPORTED_VERSION
from compatibility_lab.compatibility.schemas import (
    CandidateData,
    CandidatePage,
    CandidateSummary,
    CandidateView,
    ComparisonResult,
    ComparisonView,
    CreateComparison,
)
from compatibility_lab.exceptions import DomainError
from compatibility_lab.identity.domain import BrowserAuth, Principal
from compatibility_lab.identity.service import IdentityService
from compatibility_lab.profiles.persistence import ProfileRepository
from compatibility_lab.profiles.schemas import ProfileInput
from compatibility_lab.questionnaires.catalog import validated_definition
from compatibility_lab.questionnaires.persistence import QuestionnaireRepository
from compatibility_lab.questionnaires.rules import validate_answers
from compatibility_lab.questionnaires.schemas import Answer, Definition


def unavailable() -> DomainError:
    return DomainError(
        404, "comparison_not_found", "This comparison or candidate is not available."
    )


class ComparisonService:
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

    def _candidate(self, repo: ComparisonRepository, candidate_id: str) -> CandidateData:
        row = repo.candidate(candidate_id)
        if row is None:
            raise unavailable()
        return CandidateData.model_validate(row.data)

    def _definition(self, tx: Session, version: str) -> Definition:
        row = QuestionnaireRepository(tx).version(version)
        if row is None or version != SUPPORTED_VERSION or row.checksum != SUPPORTED_CHECKSUM:
            raise DomainError(
                409,
                "rules_unavailable",
                "No comparison rules are published for this questionnaire.",
            )
        return validated_definition(row)

    def candidates(self, browser: BrowserAuth, after: str | None, limit: int) -> CandidatePage:
        with self.sessions.begin() as tx:
            self._authorize(tx, browser)
            rows = ComparisonRepository(tx).candidates(after, limit + 1)
            items = []
            for row in rows[:limit]:
                data = CandidateData.model_validate(row.data)
                items.append(
                    CandidateSummary(
                        id=row.id,
                        revision=row.revision,
                        display_name=data.profile.display_name,
                        description=data.description,
                        questionnaire_version=data.questionnaire_version,
                    )
                )
            return CandidatePage(
                items=items, next_after=items[-1].id if len(rows) > limit else None
            )

    def candidate(self, browser: BrowserAuth, candidate_id: str) -> CandidateView:
        with self.sessions.begin() as tx:
            self._authorize(tx, browser)
            data = self._candidate(ComparisonRepository(tx), candidate_id)
            definition = self._definition(tx, data.questionnaire_version)
            data.answers = validate_answers(definition, data.answers)
            return CandidateView(candidate=data, definition=definition)

    def _view(
        self, repo: ComparisonRepository, owner: Principal, row: ComparisonRun
    ) -> ComparisonView:
        result = ComparisonResult.model_validate(row.result)
        candidate = self._candidate(repo, row.candidate_id)
        inputs = repo.inputs(owner, row.profile_id, result.questionnaire_version)
        if inputs is None or (
            result.answers_revision > 0
            and not repo.has_answer_revision(
                row.profile_id, result.questionnaire_version, result.answers_revision
            )
        ):
            raise unavailable()
        return ComparisonView(
            id=row.id,
            created_at=row.created_at,
            stale=(
                inputs.profile_revision != result.profile_revision
                or inputs.answers_revision != result.answers_revision
                or candidate.revision != result.candidate_revision
                or result.rule_version != RULE_VERSION
            ),
            result=result,
        )

    def read(self, browser: BrowserAuth, run_id: UUID) -> ComparisonView:
        with self.sessions.begin() as tx:
            owner = self._authorize(tx, browser)
            repo = ComparisonRepository(tx)
            row = repo.run(owner, run_id)
            if row is None:
                raise unavailable()
            return self._view(repo, owner, row)

    def create(self, browser: BrowserAuth, request: CreateComparison) -> ComparisonView:
        with self.sessions.begin() as tx:
            owner = self._authorize(tx, browser, write=True)
            if ProfileRepository(tx).owned(owner, request.profile_id, lock=True) is None:
                raise unavailable()
            repo = ComparisonRepository(tx)
            candidate = self._candidate(repo, request.candidate_id)
            definition = self._definition(tx, request.questionnaire_version)
            if candidate.questionnaire_version != definition.version:
                raise DomainError(409, "version_mismatch", "Choose the same questionnaire edition.")
            inputs = repo.inputs(owner, request.profile_id, definition.version)
            if inputs is None:
                raise unavailable()
            payload = request.model_dump(mode="json")
            existing = repo.by_request(request.profile_id, request.request_id)
            if existing:
                return self._existing(repo, owner, existing, payload)
            if (
                inputs.profile_revision != request.expected_profile_revision
                or inputs.answers_revision != request.expected_answers_revision
                or candidate.revision != request.expected_candidate_revision
            ):
                raise DomainError(
                    409, "revision_conflict", "Inputs changed. Reload before comparing."
                )
            profile = ProfileInput.model_validate(inputs.profile_data)
            own_answers = validate_answers(
                definition, [Answer.model_validate(a) for a in inputs.answers]
            )
            their_answers = validate_answers(definition, candidate.answers)
            directions = [
                compare_direction(
                    "you_to_candidate",
                    definition,
                    profile,
                    candidate.profile,
                    own_answers,
                    their_answers,
                ),
                compare_direction(
                    "candidate_to_you",
                    definition,
                    candidate.profile,
                    profile,
                    their_answers,
                    own_answers,
                ),
            ]
            result = ComparisonResult(
                rule_version=RULE_VERSION,
                questionnaire_version=definition.version,
                questionnaire_checksum=SUPPORTED_CHECKSUM,
                profile_id=request.profile_id,
                profile_revision=inputs.profile_revision,
                answers_revision=inputs.answers_revision,
                candidate_id=candidate.id,
                candidate_revision=candidate.revision,
                candidate_name=candidate.profile.display_name,
                eligibility=eligibility([d.eligibility for d in directions]),
                directions=directions,
            )
            row = repo.create(
                request.profile_id,
                candidate.id,
                request.request_id,
                payload,
                result.model_dump(mode="json"),
            )
            ProfileRepository(tx).touch_data(request.profile_id)
            return self._existing(repo, owner, row, payload)

    def _existing(
        self,
        repo: ComparisonRepository,
        owner: Principal,
        row: ComparisonRun,
        payload: dict[str, object],
    ) -> ComparisonView:
        if row.request != payload:
            raise DomainError(409, "request_reused", "Use a new request ID for different inputs.")
        return self._view(repo, owner, row)
