from fastapi import APIRouter, Request
from starlette.responses import JSONResponse

from compatibility_lab.errors import ErrorEnvelope, error_response
from compatibility_lab.health.schemas import HealthResponse
from compatibility_lab.health.service import HealthService


def create_router(health: HealthService) -> APIRouter:
    router = APIRouter(prefix="/api/v1/health", tags=["system"])

    @router.get("", response_model=HealthResponse, operation_id="health")
    def live() -> HealthResponse:
        return HealthResponse(status="ok")

    @router.get(
        "/ready",
        response_model=HealthResponse,
        operation_id="readiness",
        responses={503: {"model": ErrorEnvelope}},
    )
    def ready(request: Request) -> HealthResponse | JSONResponse:
        if not health.is_ready():
            return error_response(
                request,
                503,
                "service_unavailable",
                "The database is not ready. Try again shortly.",
            )
        return HealthResponse(status="ready")

    return router
