import json
from concurrent.futures import ThreadPoolExecutor
from copy import deepcopy
from importlib.resources import files

import pytest
from conftest import parallel_clients, sign_in
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, delete, select, update
from sqlalchemy.exc import DBAPIError
from sqlalchemy.orm import Session

from compatibility_lab.config import Settings
from compatibility_lab.identity.http import COOKIE_NAME
from compatibility_lab.main import create_app
from compatibility_lab.profiles.models import Profile
from compatibility_lab.questionnaires.models import AnswerRevision, AnswerSet, QuestionnaireVersion
from compatibility_lab.questionnaires.rules import definition_checksum


def setup(client: TestClient) -> tuple[str, str]:
    csrf = sign_in(client)
    profile = client.get("/api/v1/profiles/me").json()
    return f"/api/v1/questionnaires/core-v1/profiles/{profile['id']}", csrf


def test_save_resume_and_paginated_immutable_revisions(client: TestClient) -> None:
    path, csrf = setup(client)
    catalogue = client.get("/api/v1/questionnaires/current").json()
    published = json.loads(
        files("compatibility_lab.questionnaires").joinpath("core_v1.json").read_text()
    )
    assert catalogue["definition"] == published
    assert catalogue["checksum"] == definition_checksum(published)
    assert len(catalogue["definition"]["questions"]) == 18
    empty = client.get(path + "/answers").json()
    assert empty["revision"] == 0 and empty["saved_at"] is None
    assert client.get(path + "/revisions").json()["items"] == []
    first = client.put(
        path + "/answers",
        json={
            "expected_revision": 0,
            "answers": [
                {"question_key": "children", "self_state": "answered", "self_choice": "wants"}
            ],
        },
        headers={"X-CSRF-Token": csrf},
    )
    assert first.status_code == 200
    assert first.json()["revision"] == 1 and len(first.json()["answers"]) == 18
    assert first.json()["progress"]["answered_self"] == 1
    second = client.put(
        path + "/answers",
        json={
            "expected_revision": 1,
            "answers": [
                {
                    "question_key": "children",
                    "self_state": "answered",
                    "self_choice": "does_not_want",
                }
            ],
        },
        headers={"X-CSRF-Token": csrf},
    )
    assert second.status_code == 200 and second.json()["revision"] == 2
    assert client.get(path + "/answers").json() == second.json()
    assert client.get(path + "/answers?revision=1").json() == first.json()
    history = client.get(path + "/revisions?limit=1").json()
    assert history["items"][0]["revision"] == 2 and history["next_before"] == 2
    older = client.get(path + "/revisions?limit=1&before=2").json()
    assert older["items"][0]["revision"] == 1 and older["next_before"] is None
    assert client.get(path + "/answers?revision=99").status_code == 404
    assert client.get(path + "/answers?revision=0").status_code == 422


def test_validation_does_not_store_or_echo_invalid_answers(client: TestClient) -> None:
    path, csrf = setup(client)
    response = client.put(
        path + "/answers",
        json={
            "expected_revision": 0,
            "answers": [
                {
                    "question_key": "children",
                    "self_state": "answered",
                    "self_choice": "private-unsupported-value",
                }
            ],
        },
        headers={"X-CSRF-Token": csrf},
    )
    assert response.status_code == 422
    assert response.json()["error"]["fields"][0]["path"] == ["body", "answers", 0, "self_choice"]
    assert "private-unsupported-value" not in response.text
    assert client.get(path + "/answers").json()["revision"] == 0
    assert client.get(path + "/revisions").json()["items"] == []


def test_scope_csrf_and_forged_ownership(client: TestClient) -> None:
    path, csrf = setup(client)
    payload = {"expected_revision": 0, "answers": []}
    assert client.put(path + "/answers", json=payload).status_code == 403
    assert (
        client.put(
            path + "/answers",
            json={**payload, "profile_id": "spoof"},
            headers={"X-CSRF-Token": csrf},
        ).status_code
        == 422
    )
    csrf = sign_in(client, "noah@example.com")
    assert client.get(path + "/answers").status_code == 404
    assert client.get(path + "/revisions").status_code == 404
    assert (
        client.put(path + "/answers", json=payload, headers={"X-CSRF-Token": csrf}).status_code
        == 404
    )


def test_concurrent_create_and_update_have_one_winner(
    client: TestClient, identity_url: str
) -> None:
    path, csrf = setup(client)

    def write(item: tuple[TestClient, int]) -> int:
        other, revision = item
        return other.put(
            path + "/answers",
            json={"expected_revision": revision, "answers": []},
            headers={"X-CSRF-Token": csrf},
        ).status_code

    with parallel_clients(client, identity_url) as peers, ThreadPoolExecutor(max_workers=2) as pool:
        assert sorted(pool.map(write, zip(peers, [0, 0], strict=True))) == [200, 409]
        assert sorted(pool.map(write, zip(peers, [1, 1], strict=True))) == [200, 409]
    assert client.get(path + "/answers").json()["revision"] == 2
    assert [item["revision"] for item in client.get(path + "/revisions").json()["items"]] == [2, 1]


def test_a_new_catalogue_does_not_migrate_old_answers(
    client: TestClient, identity_url: str
) -> None:
    path, csrf = setup(client)
    old_definition = client.get("/api/v1/questionnaires/current").json()
    saved = client.put(
        path + "/answers",
        json={
            "expected_revision": 0,
            "answers": [
                {"question_key": "children", "self_state": "answered", "self_choice": "wants"}
            ],
        },
        headers={"X-CSRF-Token": csrf},
    ).json()
    newer = deepcopy(old_definition["definition"])
    newer["version"] = "core-v2"
    newer["questions"][0]["title"] = "A revised family question"
    engine = create_engine(identity_url, hide_parameters=True)
    try:
        with Session(engine) as tx, tx.begin():
            tx.add(
                QuestionnaireVersion(
                    version="core-v2", definition=newer, checksum=definition_checksum(newer)
                )
            )
        with TestClient(
            create_app(
                Settings(database_url=identity_url, current_questionnaire_version="core-v2")
            ),
            base_url="http://127.0.0.1:8000",
        ) as upgraded:
            upgraded.cookies.set(COOKIE_NAME, client.cookies.get(COOKIE_NAME), path="/api/v1")
            upgraded.headers["X-Account-ID"] = client.headers["X-Account-ID"]
            assert (
                upgraded.get("/api/v1/questionnaires/current").json()["definition"]["version"]
                == "core-v2"
            )
            old_again = upgraded.get("/api/v1/questionnaires/core-v1").json()
            assert old_again["definition"] == old_definition["definition"]
            assert (
                old_again["checksum"] == old_definition["checksum"] and not old_again["is_current"]
            )
            assert upgraded.get(path + "/answers").json() == saved
            assert (
                upgraded.get(path.replace("core-v1", "core-v2") + "/answers").json()["revision"]
                == 0
            )
            page = upgraded.get("/api/v1/questionnaires/versions?limit=1").json()
            assert len(page["items"]) == 1 and page["next_after"] == "core-v1"
            assert (
                upgraded.get("/api/v1/questionnaires/versions?after=core-v1&limit=1").json()[
                    "items"
                ][0]["version"]
                == "core-v2"
            )
    finally:
        engine.dispose()


def test_database_protects_history_but_allows_profile_data_purge(
    client: TestClient, identity_url: str
) -> None:
    path, csrf = setup(client)
    client.put(
        path + "/answers",
        json={"expected_revision": 0, "answers": []},
        headers={"X-CSRF-Token": csrf},
    )
    engine = create_engine(identity_url, hide_parameters=True)
    try:
        with pytest.raises(DBAPIError), engine.begin() as tx:
            tx.execute(update(QuestionnaireVersion).values(checksum="changed"))
        with pytest.raises(DBAPIError), engine.begin() as tx:
            tx.execute(delete(QuestionnaireVersion))
        with pytest.raises(DBAPIError), engine.begin() as tx:
            tx.execute(update(AnswerRevision).values(answers=[]))
        with Session(engine) as tx, tx.begin():
            tx.execute(delete(Profile))
        with Session(engine) as tx:
            assert tx.scalar(select(AnswerSet.id)) is None
            assert tx.scalar(select(AnswerRevision.answer_set_id)) is None
            assert tx.get(QuestionnaireVersion, "core-v1") is not None
    finally:
        engine.dispose()
