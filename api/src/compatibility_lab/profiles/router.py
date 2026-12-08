from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends

from compatibility_lab.config import Settings
from compatibility_lab.errors import ErrorEnvelope
from compatibility_lab.identity.domain import BrowserAuth
from compatibility_lab.identity.http import auth_dependency
from compatibility_lab.profiles.domain import ProfileRecord
from compatibility_lab.profiles.schemas import ProfileInput, ProfileUpdate, ProfileView
from compatibility_lab.profiles.service import ProfileService


def view(record: ProfileRecord) -> ProfileView:
    return ProfileView.model_validate({**record.data, "id": record.id, "revision": record.revision})


def create_router(service: ProfileService, settings: Settings) -> APIRouter:
    router = APIRouter(
        prefix="/api/v1/profiles",
        tags=["profiles"],
        responses={
            400: {"model": ErrorEnvelope},
            401: {"model": ErrorEnvelope},
            403: {"model": ErrorEnvelope},
            404: {"model": ErrorEnvelope},
            409: {"model": ErrorEnvelope},
        },
    )
    auth = auth_dependency(settings)

    @router.get("/me", response_model=ProfileView | None, operation_id="my_profile")
    def mine(browser: Annotated[BrowserAuth, Depends(auth)]) -> ProfileView | None:
        found = service.read(browser)
        return view(found) if found else None

    @router.get("/{profile_id}", response_model=ProfileView, operation_id="profile")
    def profile(profile_id: UUID, browser: Annotated[BrowserAuth, Depends(auth)]) -> ProfileView:
        found = service.read(browser, profile_id)
        assert found is not None
        return view(found)

    @router.post("", response_model=ProfileView, status_code=201, operation_id="create_profile")
    def create(data: ProfileInput, browser: Annotated[BrowserAuth, Depends(auth)]) -> ProfileView:
        return view(service.create(browser, data))

    @router.put("/{profile_id}", response_model=ProfileView, operation_id="update_profile")
    def update(
        profile_id: UUID, data: ProfileUpdate, browser: Annotated[BrowserAuth, Depends(auth)]
    ) -> ProfileView:
        return view(service.update(browser, profile_id, data))

    return router
