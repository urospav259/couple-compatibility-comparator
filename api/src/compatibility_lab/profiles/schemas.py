from collections.abc import Sequence
from typing import Literal, Self
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, model_validator

Gender = Literal["woman", "man", "non_binary", "self_described"]
Intent = Literal["long_term", "short_term", "friendship", "exploring"]
DisclosureField = Literal["age", "gender", "orientation", "relationship_intent"]
PreferenceMode = Literal["unknown", "any", "selected"]


class PartnerPreferences(BaseModel):
    model_config = ConfigDict(extra="forbid")
    gender_mode: PreferenceMode = "unknown"
    genders: list[Gender] = Field(default_factory=list, max_length=4)
    age_mode: Literal["unknown", "any", "range"] = "unknown"
    age_min: int | None = Field(default=None, ge=18, le=120, strict=True)
    age_max: int | None = Field(default=None, ge=18, le=120, strict=True)
    intent_mode: PreferenceMode = "unknown"
    intents: list[Intent] = Field(default_factory=list, max_length=4)

    @model_validator(mode="after")
    def consistent_preferences(self) -> Self:
        selections: list[tuple[PreferenceMode, Sequence[str]]] = [
            (self.gender_mode, self.genders),
            (self.intent_mode, self.intents),
        ]
        for mode, values in selections:
            if (mode == "selected") != bool(values) or len(values) != len(set(values)):
                raise ValueError("Select unique values only when a specific preference is chosen.")
        if self.age_mode == "range":
            if self.age_min is None or self.age_max is None or self.age_min > self.age_max:
                raise ValueError("Choose an adult age range with minimum not above maximum.")
        elif self.age_min is not None or self.age_max is not None:
            raise ValueError("Age bounds require the age range preference.")
        return self


class ProfileInput(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    display_name: str = Field(min_length=1, max_length=80)
    age: int | None = Field(default=None, ge=18, le=120, strict=True)
    gender: Gender | None = None
    gender_description: str | None = Field(default=None, min_length=1, max_length=80)
    orientation: str | None = Field(default=None, min_length=1, max_length=80)
    relationship_intent: Intent | None = None
    withheld_fields: list[DisclosureField] = Field(default_factory=list, max_length=4)
    preferences: PartnerPreferences = Field(default_factory=PartnerPreferences)

    @model_validator(mode="after")
    def consistent_disclosures(self) -> Self:
        if len(self.withheld_fields) != len(set(self.withheld_fields)):
            raise ValueError("Do not repeat withheld fields.")
        for field in self.withheld_fields:
            if getattr(self, field) is not None:
                raise ValueError("A withheld field cannot contain a value.")
        if self.gender != "self_described" and self.gender_description is not None:
            raise ValueError("A custom gender description requires self-described gender.")
        return self


class ProfileUpdate(ProfileInput):
    expected_revision: int = Field(ge=1, strict=True)


class ProfileView(ProfileInput):
    id: UUID
    revision: int
