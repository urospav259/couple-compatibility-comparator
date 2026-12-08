from typing import Literal
from uuid import uuid4

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError, ResponseValidationError
from pydantic import BaseModel, Field, ValidationError
from sqlalchemy.exc import SQLAlchemyError
from starlette.exceptions import HTTPException
from starlette.middleware.base import RequestResponseEndpoint
from starlette.responses import JSONResponse, Response

from compatibility_lab.exceptions import DomainError


class FieldError(BaseModel):
    path: list[str | int]
    code: str


class ErrorBody(BaseModel):
    code: str
    message: str
    request_id: str
    fields: list[FieldError] = Field(default_factory=list)


class ErrorEnvelope(BaseModel):
    error: ErrorBody


def error_response(
    request: Request,
    status: int,
    code: str,
    message: str,
    fields: list[FieldError] | None = None,
) -> JSONResponse:
    body = ErrorEnvelope(
        error=ErrorBody(
            code=code,
            message=message,
            request_id=request.state.request_id,
            fields=fields or [],
        )
    )
    return JSONResponse(status_code=status, content=body.model_dump())


def install_error_handlers(app: FastAPI) -> None:
    @app.middleware("http")
    async def request_id(request: Request, call_next: RequestResponseEndpoint) -> Response:
        request.state.request_id = str(uuid4())
        response = await call_next(request)
        response.headers["X-Request-ID"] = request.state.request_id
        if request.url.path.startswith("/api/v1/"):
            response.headers["Cache-Control"] = "no-store"
        return response

    @app.exception_handler(RequestValidationError)
    async def validation_error(request: Request, exc: RequestValidationError) -> JSONResponse:
        fields = [FieldError(path=list(err["loc"]), code=err["type"]) for err in exc.errors()]
        return error_response(
            request, 422, "validation_error", "Check the submitted fields.", fields
        )

    @app.exception_handler(HTTPException)
    async def http_error(request: Request, exc: HTTPException) -> JSONResponse:
        code: Literal["not_found", "http_error"] = (
            "not_found" if exc.status_code == 404 else "http_error"
        )
        return error_response(request, exc.status_code, code, "The request could not be completed.")

    @app.exception_handler(DomainError)
    async def domain_error(request: Request, exc: DomainError) -> JSONResponse:
        response = error_response(request, exc.status, exc.code, exc.message)
        if exc.status == 429 and exc.retry_after is not None:
            response.headers["Retry-After"] = str(exc.retry_after)
        return response

    @app.exception_handler(ValidationError)
    @app.exception_handler(ResponseValidationError)
    async def invalid_saved_data(request: Request, exc: Exception) -> JSONResponse:
        # Never let validation reprs containing stored private text reach an error response/log.
        return error_response(
            request, 503, "saved_data_invalid", "Saved data could not be loaded safely."
        )

    @app.exception_handler(SQLAlchemyError)
    async def database_error(request: Request, exc: SQLAlchemyError) -> JSONResponse:
        return error_response(
            request,
            503,
            "service_unavailable",
            "The service is temporarily unavailable. Try again shortly.",
        )
