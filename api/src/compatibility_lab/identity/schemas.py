from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class LoginInput(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=False)
    email: EmailStr
    password: str = Field(
        min_length=1,
        max_length=128,
        repr=False,
        json_schema_extra={"writeOnly": True, "format": "password"},
    )


class UserView(BaseModel):
    id: UUID
    workspace_id: UUID
    email: str
    display_name: str


class SessionView(BaseModel):
    user: UserView | None
    csrf_token: str
    expires_at: datetime
