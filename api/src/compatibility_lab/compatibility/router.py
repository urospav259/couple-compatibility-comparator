from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query

from compatibility_lab.compatibility.schemas import (
    CandidatePage,
    CandidateView,
    ComparisonView,
    CreateComparison,
)
from compatibility_lab.compatibility.service import ComparisonService
from compatibility_lab.config import Settings
from compatibility_lab.errors import ErrorEnvelope
from compatibility_lab.identity.domain import BrowserAuth
from compatibility_lab.identity.http import auth_dependency


def create_router(service: ComparisonService, settings: Settings) -> APIRouter:
    router = APIRouter(
        prefix="/api/v1/comparisons",
        tags=["comparisons"],
        responses={status: {"model": ErrorEnvelope} for status in (400, 401, 403, 404, 409)},
    )
    auth = auth_dependency(settings)

    @router.get("/candidates", response_model=CandidatePage, operation_id="comparison_candidates")
    def candidates(
        browser: Annotated[BrowserAuth, Depends(auth)],
        after: Annotated[str | None, Query(max_length=64)] = None,
        limit: Annotated[int, Query(ge=1, le=20)] = 10,
    ) -> CandidatePage:
        return service.candidates(browser, after, limit)

    @router.get(
        "/candidates/{candidate_id}",
        response_model=CandidateView,
        operation_id="comparison_candidate",
    )
    def candidate(
        candidate_id: str, browser: Annotated[BrowserAuth, Depends(auth)]
    ) -> CandidateView:
        return service.candidate(browser, candidate_id)

    @router.post("", response_model=ComparisonView, operation_id="create_comparison")
    def create(
        data: CreateComparison, browser: Annotated[BrowserAuth, Depends(auth)]
    ) -> ComparisonView:
        return service.create(browser, data)

    @router.get("/{run_id}", response_model=ComparisonView, operation_id="comparison_result")
    def read(run_id: UUID, browser: Annotated[BrowserAuth, Depends(auth)]) -> ComparisonView:
        return service.read(browser, run_id)

    return router
