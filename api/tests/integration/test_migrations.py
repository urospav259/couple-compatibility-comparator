import os
from pathlib import Path
from uuid import uuid4

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, inspect
from sqlalchemy.engine import make_url
from sqlalchemy.orm import Session

from compatibility_lab.config import Settings
from compatibility_lab.database import Workspace
from compatibility_lab.main import create_app


@pytest.mark.integration
def test_migration_schema_and_readiness(monkeypatch: pytest.MonkeyPatch) -> None:
    url = os.environ["TEST_DATABASE_URL"]
    assert make_url(url).database == "dating_poc_test", "Use the isolated test database only."
    monkeypatch.setenv("DATING_DATABASE_URL", url)
    config = Config(str(Path(__file__).resolve().parents[2] / "alembic.ini"))
    engine = create_engine(url)
    try:
        # Schema-specific isolation: do not drop or reset an existing database.
        schema = "test_" + uuid4().hex
        with engine.begin() as connection:
            connection.exec_driver_sql(f'CREATE SCHEMA "{schema}"')
        options = f"-csearch_path={schema}"
        scoped = (
            make_url(url)
            .update_query_dict({"options": options})
            .render_as_string(hide_password=False)
        )
        monkeypatch.setenv("DATING_DATABASE_URL", scoped)
        scoped_engine = create_engine(scoped)
        try:
            command.upgrade(config, "0001_workspaces")
            with Session(scoped_engine) as tx, tx.begin():
                previous = Workspace(name="Existing workspace before identity migration")
                tx.add(previous)
                tx.flush()
                previous_id = previous.id
            command.upgrade(config, "head")
            with Session(scoped_engine) as tx:
                assert tx.get(Workspace, previous_id) is not None
            command.check(config)
            command.upgrade(config, "head")
            assert "workspaces" in inspect(scoped_engine).get_table_names()
            with Session(scoped_engine) as session:
                workspace = Workspace(name="Synthetic test workspace")
                session.add(workspace)
                session.flush()
                assert workspace.id is not None
                session.rollback()
            with TestClient(create_app(Settings(database_url=scoped))) as client:
                assert client.get("/api/v1/health/ready").json() == {"status": "ready"}
            command.downgrade(config, "base")
            assert "workspaces" not in inspect(scoped_engine).get_table_names()
            command.upgrade(config, "head")
        finally:
            scoped_engine.dispose()
            with engine.begin() as connection:
                connection.exec_driver_sql(f'DROP SCHEMA "{schema}" CASCADE')
    finally:
        engine.dispose()
