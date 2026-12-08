from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from fastapi.exceptions import RequestValidationError

from compatibility_lab.config import Settings
from compatibility_lab.errors import ErrorEnvelope
from compatibility_lab.identity.domain import BrowserAuth
from compatibility_lab.identity.http import auth_dependency
from compatibility_lab.questionnaires.rules import AnswerIssue
from compatibility_lab.questionnaires.schemas import (
    AnswersView,
    QuestionnaireView,
    RevisionPage,
    SaveAnswers,
    VersionPage,
)
from compatibility_lab.questionnaires.service import QuestionnaireService


def create_router(service: QuestionnaireService, settings: Settings) -> APIRouter:
    router = APIRouter(
        prefix="/api/v1/questionnaires",
        tags=["questionnaires"],
        responses={
            400: {"model": ErrorEnvelope},
            401: {"model": ErrorEnvelope},
            403: {"model": ErrorEnvelope},
            404: {"model": ErrorEnvelope},
            409: {"model": ErrorEnvelope},
        },
    )
    auth = auth_dependency(settings)

    @router.get("/current", response_model=QuestionnaireView, operation_id="current_questionnaire")
    def current(browser: Annotated[BrowserAuth, Depends(auth)]) -> QuestionnaireView:
        return service.definition(browser)

    @router.get("/versions", response_model=VersionPage, operation_id="questionnaire_versions")
    def versions(
        browser: Annotated[BrowserAuth, Depends(auth)],
        after: Annotated[str | None, Query(max_length=64)] = None,
        limit: Annotated[int, Query(ge=1, le=50)] = 10,
    ) -> VersionPage:
        return service.versions(browser, after, limit)

    @router.get(
        "/{version}", response_model=QuestionnaireView, operation_id="questionnaire_definition"
    )
    def definition(
        version: str, browser: Annotated[BrowserAuth, Depends(auth)]
    ) -> QuestionnaireView:
        return service.definition(browser, version)

    @router.get(
        "/{version}/profiles/{profile_id}/answers",
        response_model=AnswersView,
        operation_id="questionnaire_answers",
    )
    def read(
        version: str,
        profile_id: UUID,
        browser: Annotated[BrowserAuth, Depends(auth)],
        revision: Annotated[int | None, Query(ge=1)] = None,
    ) -> AnswersView:
        return service.read(browser, profile_id, version, revision)

    @router.put(
        "/{version}/profiles/{profile_id}/answers",
        response_model=AnswersView,
        operation_id="save_questionnaire_answers",
    )
    def save(
        version: str,
        profile_id: UUID,
        data: SaveAnswers,
        browser: Annotated[BrowserAuth, Depends(auth)],
    ) -> AnswersView:
        try:
            return service.save(browser, profile_id, version, data)
        except AnswerIssue as exc:
            raise RequestValidationError(
                [{"loc": ("body", "answers", exc.index, exc.field), "type": exc.code}]
            ) from None

    @router.get(
        "/{version}/profiles/{profile_id}/revisions",
        response_model=RevisionPage,
        operation_id="questionnaire_history",
    )
    def history(
        version: str,
        profile_id: UUID,
        browser: Annotated[BrowserAuth, Depends(auth)],
        before: Annotated[int | None, Query(ge=1)] = None,
        limit: Annotated[int, Query(ge=1, le=50)] = 10,
    ) -> RevisionPage:
        return service.history(browser, profile_id, version, before, limit)

    return router
