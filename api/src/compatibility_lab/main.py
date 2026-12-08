from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from compatibility_lab.compatibility.router import create_router as create_comparison_router
from compatibility_lab.compatibility.service import ComparisonService
from compatibility_lab.config import Settings
from compatibility_lab.errors import ErrorEnvelope, install_error_handlers
from compatibility_lab.exports.router import create_router as create_export_router
from compatibility_lab.exports.service import ExportService
from compatibility_lab.health.persistence import HealthRepository
from compatibility_lab.health.router import create_router as create_health_router
from compatibility_lab.health.service import HealthService
from compatibility_lab.identity.passwords import Passwords
from compatibility_lab.identity.router import create_router as create_identity_router
from compatibility_lab.identity.service import IdentityService
from compatibility_lab.privacy.router import create_router as create_privacy_router
from compatibility_lab.privacy.service import PrivacyService
from compatibility_lab.profiles.router import create_router as create_profile_router
from compatibility_lab.profiles.service import ProfileService
from compatibility_lab.questionnaires.router import create_router as create_questionnaire_router
from compatibility_lab.questionnaires.service import QuestionnaireService
from compatibility_lab.sources.router import create_router as create_source_router
from compatibility_lab.sources.service import SourceService


def create_app(settings: Settings | None = None) -> FastAPI:
    config = settings or Settings()
    engine = create_engine(
        config.database_url.get_secret_value(),
        pool_pre_ping=True,
        hide_parameters=True,
        connect_args={"connect_timeout": 3},
    )
    health = HealthService(HealthRepository(engine))
    sessions = sessionmaker(engine)
    identity = IdentityService(sessions, Passwords())

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        try:
            yield
        finally:
            engine.dispose()

    app = FastAPI(
        title="Compatibility Lab API",
        version="0.1.0",
        responses={422: {"model": ErrorEnvelope}, 503: {"model": ErrorEnvelope}},
        description="Explainable comparisons of synthetic profiles. No AI calls are made.",
        docs_url="/api/docs",
        redoc_url=None,
        openapi_url="/api/openapi.json",
        lifespan=lifespan,
    )
    install_error_handlers(app)

    app.include_router(create_health_router(health))
    app.include_router(create_identity_router(identity, config))
    app.include_router(create_profile_router(ProfileService(sessions, identity), config))

    app.include_router(
        create_questionnaire_router(
            QuestionnaireService(sessions, identity, config.current_questionnaire_version), config
        )
    )

    app.include_router(create_comparison_router(ComparisonService(sessions, identity), config))

    app.include_router(create_source_router(SourceService(sessions, identity), config))
    app.include_router(create_privacy_router(PrivacyService(sessions, identity), config))
    app.include_router(create_export_router(ExportService(sessions, identity), config))
    # Compile included routes and their contracts before requests run concurrently.
    # This also fails startup on an invalid public schema, without querying the DB.
    app.openapi()
    return app
