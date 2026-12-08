from dataclasses import asdict
from typing import Annotated

from fastapi import APIRouter, Depends, Request, Response

from compatibility_lab.config import Settings
from compatibility_lab.errors import ErrorEnvelope
from compatibility_lab.identity.domain import BrowserAuth, SessionResult
from compatibility_lab.identity.http import COOKIE_NAME, auth_dependency
from compatibility_lab.identity.schemas import LoginInput, SessionView
from compatibility_lab.identity.service import IdentityService


def create_router(service: IdentityService, settings: Settings) -> APIRouter:
    router = APIRouter(
        prefix="/api/v1/session",
        tags=["identity"],
        responses={
            401: {"model": ErrorEnvelope},
            403: {"model": ErrorEnvelope},
            429: {"model": ErrorEnvelope},
        },
    )
    auth = auth_dependency(settings)

    def render(result: SessionResult, response: Response) -> SessionView:
        if result.new_cookie:
            response.set_cookie(
                COOKIE_NAME,
                result.new_cookie,
                httponly=True,
                secure=settings.cookie_secure,
                samesite="lax",
                path="/api/v1",
                max_age=8 * 3600 if result.user else 15 * 60,
            )
        return SessionView.model_validate(
            {
                "user": asdict(result.user) if result.user else None,
                "csrf_token": result.csrf_token,
                "expires_at": result.expires_at,
            }
        )

    @router.get("", response_model=SessionView, operation_id="session")
    def session(response: Response, browser: Annotated[BrowserAuth, Depends(auth)]) -> SessionView:
        return render(service.bootstrap(browser.token), response)

    @router.post("/login", response_model=SessionView, operation_id="login")
    def login(
        data: LoginInput,
        request: Request,
        response: Response,
        browser: Annotated[BrowserAuth, Depends(auth)],
    ) -> SessionView:
        client = request.client.host if request.client else "unknown"
        return render(
            service.login(browser.token, browser.csrf, str(data.email), data.password, client),
            response,
        )

    @router.post("/logout", response_model=SessionView, operation_id="logout")
    def logout(response: Response, browser: Annotated[BrowserAuth, Depends(auth)]) -> SessionView:
        return render(service.logout(browser.token, browser.csrf), response)

    return router
