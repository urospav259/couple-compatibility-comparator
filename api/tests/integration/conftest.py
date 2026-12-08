import os
from collections.abc import Iterator
from contextlib import ExitStack, contextmanager
from pathlib import Path
from uuid import uuid4

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.engine import make_url

from compatibility_lab.config import Settings
from compatibility_lab.identity.http import COOKIE_NAME
from compatibility_lab.main import create_app
from compatibility_lab.seed import seed_demo


@pytest.fixture
def identity_url(monkeypatch: pytest.MonkeyPatch) -> Iterator[str]:
    url = os.environ["TEST_DATABASE_URL"]
    assert make_url(url).database == "dating_poc_test"
    engine = create_engine(url, hide_parameters=True)
    schema = "test_" + uuid4().hex
    with engine.begin() as tx:
        tx.exec_driver_sql(f'CREATE SCHEMA "{schema}"')
    scoped = (
        make_url(url)
        .update_query_dict({"options": f"-csearch_path={schema}"})
        .render_as_string(hide_password=False)
    )
    monkeypatch.setenv("DATING_DATABASE_URL", scoped)
    monkeypatch.setenv("DATING_ENVIRONMENT", "test")
    try:
        config = Config(str(Path(__file__).resolve().parents[2] / "alembic.ini"))
        command.upgrade(config, "head")
        assert seed_demo(Settings(database_url=scoped)) == 2
        yield scoped
    finally:
        with engine.begin() as tx:
            tx.exec_driver_sql(f'DROP SCHEMA "{schema}" CASCADE')
        engine.dispose()


@pytest.fixture
def client(identity_url: str) -> Iterator[TestClient]:
    with TestClient(
        create_app(Settings(database_url=identity_url)), base_url="http://127.0.0.1:8000"
    ) as client:
        yield client


def sign_in(client: TestClient, email: str = "maya@example.com") -> str:
    csrf = client.get("/api/v1/session").json()["csrf_token"]
    response = client.post(
        "/api/v1/session/login",
        json={"email": email, "password": "DemoOnly!2026"},
        headers={"X-CSRF-Token": csrf},
    )
    assert response.status_code == 200
    client.headers["X-Account-ID"] = response.json()["user"]["id"]
    return str(response.json()["csrf_token"])


@contextmanager
def parallel_clients(client: TestClient, database_url: str) -> Iterator[list[TestClient]]:
    """Construct/lifespan apps serially; only their independent HTTP requests run in parallel."""
    with ExitStack() as stack:
        peers = [
            stack.enter_context(
                TestClient(
                    create_app(Settings(database_url=database_url)),
                    base_url="http://127.0.0.1:8000",
                )
            )
            for _ in range(2)
        ]
        token = client.cookies.get(COOKIE_NAME)
        assert token is not None
        for peer in peers:
            peer.cookies.set(COOKIE_NAME, token, path="/api/v1")
            peer.headers["X-Account-ID"] = client.headers["X-Account-ID"]
        yield peers
