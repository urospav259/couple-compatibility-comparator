from sqlalchemy.orm import Session, sessionmaker

from compatibility_lab.compatibility.schemas import ComparisonResult
from compatibility_lab.exceptions import DomainError
from compatibility_lab.exports.encoding import MAX_EXPORT_RECORDS, encode_dataset
from compatibility_lab.exports.persistence import ExportRepository
from compatibility_lab.exports.schemas import ExportRequest
from compatibility_lab.identity.domain import BrowserAuth
from compatibility_lab.identity.service import IdentityService
from compatibility_lab.profiles.access import checked_data_revision
from compatibility_lab.profiles.persistence import ProfileRepository
from compatibility_lab.questionnaires.catalog import validated_definition
from compatibility_lab.questionnaires.schemas import Answer
from compatibility_lab.sources.schemas import Provenance, SourceContent


class ExportService:
    def __init__(self, sessions: sessionmaker[Session], identity: IdentityService) -> None:
        self.sessions, self.identity = sessions, identity

    def create(self, browser: BrowserAuth, request: ExportRequest) -> bytes:
        with self.sessions.begin() as tx:
            owner = self.identity.authorize(
                tx,
                browser.token,
                browser.csrf,
                write=True,
                expected_account_id=browser.expected_account_id,
            )
            profile = checked_data_revision(
                ProfileRepository(tx).owned(owner, request.profile_id, lock=True),
                request.expected_data_revision,
            )
            repo = ExportRepository(tx)
            sources, answers, runs = (
                repo.sources(profile.id),
                repo.answers(profile.id),
                repo.comparisons(profile.id),
            )
            if len(sources) + len(answers) + len(runs) > MAX_EXPORT_RECORDS:
                raise DomainError(
                    413,
                    "export_too_large",
                    "This snapshot exceeds 2,000 records. Remove old test data before exporting.",
                )
            versions = {head.questionnaire_version for head, _ in answers}
            versions.update(
                ComparisonResult.model_validate(run.result).questionnaire_version for run in runs
            )
            definitions = {
                row.version: (validated_definition(row), row.checksum)
                for row in repo.definitions(versions)
            }
            records: list[dict[str, object]] = []
            for version, (definition, checksum) in definitions.items():
                records.append(
                    {
                        "type": "questionnaire",
                        "version": version,
                        "checksum": checksum,
                        "definition": definition.model_dump(mode="json"),
                    }
                )
            source_refs = {
                source.id: f"source-{index + 1}"
                for index, source in enumerate(
                    dict((source.id, source) for source, _ in sources).values()
                )
            }
            for source, source_revision in sources:
                record: dict[str, object] = {
                    "type": "source",
                    "ref": source_refs[source.id],
                    "kind": source.kind,
                    "revision": source_revision.revision,
                    "current_revision": source.revision,
                    "provenance": Provenance.model_validate(source_revision.provenance).model_dump(
                        mode="json"
                    ),
                    "text_omitted": not request.include_text,
                }
                if request.include_text:
                    record["content"] = SourceContent.model_validate(
                        source_revision.data
                    ).model_dump(mode="json")
                records.append(record)
            for head, answer_revision in answers:
                definition, _ = definitions[head.questionnaire_version]
                kinds = {question.key: question.kind for question in definition.questions}
                projected = []
                for value in answer_revision.answers:
                    answer = Answer.model_validate(value)
                    if kinds[answer.question_key] == "text" and not request.include_text:
                        continue
                    data = answer.model_dump(mode="json")
                    if not request.include_text:
                        for key in ("self_text", "partner_text", "note"):
                            data.pop(key, None)
                    projected.append(data)
                records.append(
                    {
                        "type": "answers",
                        "version": head.questionnaire_version,
                        "revision": answer_revision.revision,
                        "current_revision": head.revision,
                        "answers": projected,
                    }
                )
            for index, run in enumerate(runs):
                result = ComparisonResult.model_validate(run.result)
                records.append(
                    {
                        "type": "comparison",
                        "ref": f"comparison-{index + 1}",
                        "rule_version": result.rule_version,
                        "questionnaire_version": result.questionnaire_version,
                        "questionnaire_checksum": result.questionnaire_checksum,
                        "profile_revision": result.profile_revision,
                        "answers_revision": result.answers_revision,
                        "candidate_id": result.candidate_id,
                        "candidate_revision": result.candidate_revision,
                        "directions": [
                            direction.model_dump(mode="json", exclude={"findings", "eligibility"})
                            for direction in result.directions
                        ],
                    }
                )
            return encode_dataset(
                records, include_text=request.include_text, data_revision=profile.data_revision
            )
