from collections.abc import Callable
from typing import Annotated
from uuid import UUID

from fastapi import Header, Request

from compatibility_lab.config import Settings
from compatibility_lab.exceptions import DomainError
from compatibility_lab.identity.domain import BrowserAuth

COOKIE_NAME = "dating_session"


def auth_dependency(settings: Settings) -> Callable[..., BrowserAuth]:
    def auth(
        request: Request,
        expected_account_id: Annotated[
            UUID | None,
            Header(
                alias="X-Account-ID",
                description=(
                    "Required on private workspace requests; must match the current session user."
                ),
            ),
        ] = None,
        csrf: Annotated[
            str | None,
            Header(
                alias="X-CSRF-Token",
                max_length=128,
                description=(
                    "Required on writes; obtain from GET /api/v1/session "
                    "and refresh after login/logout."
                ),
            ),
        ] = None,
    ) -> BrowserAuth:
        if request.method not in {"GET", "HEAD", "OPTIONS"}:
            origin = request.headers.get("origin")
            if request.headers.get("sec-fetch-site") == "cross-site" or (
                origin and origin not in settings.allowed_origins
            ):
                raise DomainError(403, "origin_forbidden", "This request origin is not allowed.")
        token = request.cookies.get(COOKIE_NAME)
        return BrowserAuth(
            token if token and len(token) <= 128 else None,
            csrf,
            expected_account_id,
        )

    return auth
