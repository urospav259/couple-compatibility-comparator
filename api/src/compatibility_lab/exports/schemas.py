from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class ExportRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    profile_id: UUID
    expected_data_revision: int = Field(ge=1, strict=True)
    include_text: bool = Field(default=False, strict=True)
