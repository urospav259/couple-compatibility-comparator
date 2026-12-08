from typing import Literal, Self
from urllib.parse import urlsplit

from pydantic import Field, SecretStr, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy.engine import make_url
from sqlalchemy.exc import ArgumentError


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_prefix="DATING_", env_file=".env", extra="forbid", hide_input_in_errors=True
    )

    current_questionnaire_version: str = Field(default="core-v1", pattern=r"^[a-z][a-z0-9-]{0,63}$")
    database_url: SecretStr
    environment: Literal["development", "test", "production"] = "development"
    cookie_secure: bool = False
    allowed_origins: list[str] = [
        "http://127.0.0.1:5173",
        "http://localhost:5173",
        "http://127.0.0.1:8000",
        "http://localhost:8000",
    ]

    @model_validator(mode="after")
    def safe_session_settings(self) -> Self:
        for origin in self.allowed_origins:
            parsed = urlsplit(origin)
            if (
                parsed.scheme not in {"http", "https"}
                or not parsed.netloc
                or parsed.path
                or parsed.query
                or parsed.fragment
                or parsed.username
            ):
                raise ValueError("Allowed origins must be exact HTTP(S) origins.")
        if self.environment == "production" and (
            not self.cookie_secure
            or not self.allowed_origins
            or any(not origin.startswith("https://") for origin in self.allowed_origins)
        ):
            raise ValueError("Production requires secure cookies and explicit HTTPS origins.")
        return self

    @field_validator("database_url")
    @classmethod
    def validate_database_url(cls, value: SecretStr) -> SecretStr:
        try:
            url = make_url(value.get_secret_value())
            valid = url.drivername == "postgresql+psycopg" and bool(url.database)
        except (ArgumentError, ValueError):
            raise ValueError("A valid PostgreSQL psycopg URL is required") from None
        if not valid:
            raise ValueError("A PostgreSQL psycopg URL with a database is required")
        return value
