from pydantic import ValidationError

from compatibility_lab.exceptions import DomainError
from compatibility_lab.questionnaires.domain import VersionRecord
from compatibility_lab.questionnaires.rules import definition_checksum
from compatibility_lab.questionnaires.schemas import Definition


def validated_definition(row: VersionRecord) -> Definition:
    """Verify the saved snapshot without filling new defaults before hashing."""
    try:
        definition = Definition.model_validate(row.definition)
    except ValidationError:
        raise DomainError(
            503, "questionnaire_unavailable", "This questionnaire cannot be loaded safely."
        ) from None
    if definition.version != row.version or row.checksum != definition_checksum(row.definition):
        raise DomainError(
            503, "questionnaire_unavailable", "This questionnaire cannot be loaded safely."
        )
    return definition
