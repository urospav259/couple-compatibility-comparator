from dataclasses import dataclass
from datetime import datetime
from uuid import UUID


@dataclass(frozen=True)
class Principal:
    id: UUID
    workspace_id: UUID
    email: str
    display_name: str


@dataclass(frozen=True, repr=False)
class SessionRecord:
    token_hash: str
    csrf_token: str
    expires_at: datetime
    principal: Principal | None
    active: bool


@dataclass(frozen=True, repr=False)
class SessionResult:
    user: Principal | None
    csrf_token: str
    expires_at: datetime
    new_cookie: str | None = None


@dataclass(frozen=True, repr=False)
class Credentials:
    principal: Principal
    password_hash: str
    active: bool


@dataclass(frozen=True, repr=False)
class BrowserAuth:
    token: str | None
    csrf: str | None
    expected_account_id: UUID | None = None
