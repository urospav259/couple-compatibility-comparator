from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query, Response

from compatibility_lab.config import Settings
from compatibility_lab.errors import ErrorEnvelope
from compatibility_lab.identity.domain import BrowserAuth
from compatibility_lab.identity.http import auth_dependency
from compatibility_lab.sources.schemas import (
    CreateSource,
    SourceExample,
    SourcePage,
    SourceRevisionPage,
    SourceView,
    UpdateSource,
)
from compatibility_lab.sources.service import SourceService


def create_router(service: SourceService, settings: Settings) -> APIRouter:
    router = APIRouter(
        prefix="/api/v1/sources",
        tags=["sources"],
        responses={status: {"model": ErrorEnvelope} for status in (400, 401, 403, 404, 409)},
    )
    auth = auth_dependency(settings)

    @router.get("/examples", response_model=list[SourceExample], operation_id="source_examples")
    def examples(browser: Annotated[BrowserAuth, Depends(auth)]) -> list[SourceExample]:
        return service.examples(browser)

    @router.get("", response_model=SourcePage, operation_id="sources")
    def page(
        profile_id: UUID,
        browser: Annotated[BrowserAuth, Depends(auth)],
        after: UUID | None = None,
        limit: Annotated[int, Query(ge=1, le=20)] = 10,
    ) -> SourcePage:
        return service.page(browser, profile_id, after, limit)

    @router.post("", response_model=SourceView, status_code=201, operation_id="create_source")
    def create(data: CreateSource, browser: Annotated[BrowserAuth, Depends(auth)]) -> SourceView:
        return service.create(browser, data)

    @router.get("/{source_id}", response_model=SourceView, operation_id="source")
    def read(
        source_id: UUID,
        browser: Annotated[BrowserAuth, Depends(auth)],
        revision: Annotated[int | None, Query(ge=1)] = None,
    ) -> SourceView:
        return service.read(browser, source_id, revision)

    @router.put("/{source_id}", response_model=SourceView, operation_id="update_source")
    def update(
        source_id: UUID, data: UpdateSource, browser: Annotated[BrowserAuth, Depends(auth)]
    ) -> SourceView:
        return service.update(browser, source_id, data)

    @router.delete("/{source_id}", status_code=204, operation_id="delete_source")
    def delete(
        source_id: UUID,
        expected_revision: Annotated[int, Query(ge=1)],
        browser: Annotated[BrowserAuth, Depends(auth)],
    ) -> Response:
        service.delete(browser, source_id, expected_revision)
        return Response(status_code=204)

    @router.get(
        "/{source_id}/revisions", response_model=SourceRevisionPage, operation_id="source_revisions"
    )
    def history(
        source_id: UUID,
        browser: Annotated[BrowserAuth, Depends(auth)],
        before: Annotated[int | None, Query(ge=1)] = None,
        limit: Annotated[int, Query(ge=1, le=20)] = 10,
    ) -> SourceRevisionPage:
        return service.history(browser, source_id, before, limit)

    return router
