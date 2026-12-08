from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query, Response

from compatibility_lab.config import Settings
from compatibility_lab.errors import ErrorEnvelope
from compatibility_lab.identity.domain import BrowserAuth
from compatibility_lab.identity.http import auth_dependency
from compatibility_lab.privacy.schemas import DataOverview
from compatibility_lab.privacy.service import PrivacyService


def create_router(service: PrivacyService, settings: Settings) -> APIRouter:
    router = APIRouter(
        prefix="/api/v1/data",
        tags=["data"],
        responses={status: {"model": ErrorEnvelope} for status in (400, 401, 403, 404, 409)},
    )
    auth = auth_dependency(settings)

    @router.get("", response_model=DataOverview, operation_id="data_overview")
    def overview(browser: Annotated[BrowserAuth, Depends(auth)]) -> DataOverview:
        return service.overview(browser)

    @router.delete("/profiles/{profile_id}", status_code=204, operation_id="purge_profile")
    def purge_profile(
        profile_id: UUID,
        expected_data_revision: Annotated[int, Query(ge=1)],
        browser: Annotated[BrowserAuth, Depends(auth)],
    ) -> Response:
        service.purge(browser, profile_id, expected_data_revision)
        return Response(status_code=204)

    @router.delete(
        "/profiles/{profile_id}/questionnaires/{version}",
        status_code=204,
        operation_id="purge_questionnaire",
    )
    def purge_questionnaire(
        profile_id: UUID,
        version: str,
        expected_data_revision: Annotated[int, Query(ge=1)],
        browser: Annotated[BrowserAuth, Depends(auth)],
    ) -> Response:
        service.purge(browser, profile_id, expected_data_revision, version)
        return Response(status_code=204)

    return router
