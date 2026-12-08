import pytest
from pydantic import ValidationError

from compatibility_lab.config import Settings


@pytest.mark.parametrize("url", ["sqlite:///data.db", "postgresql://localhost/db", "invalid"])
def test_only_selected_database_driver_is_accepted(url: str) -> None:
    with pytest.raises(ValidationError):
        Settings(database_url=url)


def test_production_requires_secure_cookie_and_https_origins() -> None:
    with pytest.raises(ValidationError):
        Settings(database_url="postgresql+psycopg://unused/unused", environment="production")
    configured = Settings(
        database_url="postgresql+psycopg://unused/unused",
        environment="production",
        cookie_secure=True,
        allowed_origins=["https://demo.example"],
    )
    assert configured.cookie_secure
