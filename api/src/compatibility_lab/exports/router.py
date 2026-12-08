from typing import Annotated

from fastapi import APIRouter, Depends, Response

from compatibility_lab.config import Settings
from compatibility_lab.errors import ErrorEnvelope
from compatibility_lab.exports.schemas import ExportRequest
from compatibility_lab.exports.service import ExportService
from compatibility_lab.identity.domain import BrowserAuth
from compatibility_lab.identity.http import auth_dependency


def create_router(service: ExportService, settings: Settings) -> APIRouter:
    router = APIRouter(
        prefix="/api/v1/exports",
        tags=["exports"],
        responses={status: {"model": ErrorEnvelope} for status in (400, 401, 403, 404, 409, 413)},
    )
    auth = auth_dependency(settings)

    @router.post(
        "",
        operation_id="export_dataset",
        response_class=Response,
        responses={
            200: {
                "content": {
                    "application/x-ndjson": {"schema": {"type": "string", "format": "binary"}}
                },
                "description": "Versioned JSONL snapshot. Text is omitted by default.",
            }
        },
    )
    def create(data: ExportRequest, browser: Annotated[BrowserAuth, Depends(auth)]) -> Response:
        return Response(
            content=service.create(browser, data),
            media_type="application/x-ndjson",
            headers={
                "Content-Disposition": 'attachment; filename="compatibility-lab-v1.jsonl"',
                "X-Content-Type-Options": "nosniff",
            },
        )

    return router
