import hashlib
import json
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from uuid import UUID, uuid4

import pytest
from alembic import command
from alembic.config import Config
from conftest import parallel_clients, sign_in
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, func, select, update
from sqlalchemy.exc import DBAPIError
from sqlalchemy.orm import Session

from compatibility_lab.compatibility.models import ComparisonRun, DemoCandidate
from compatibility_lab.profiles.models import Profile
from compatibility_lab.questionnaires.models import AnswerRevision, AnswerSet
from compatibility_lab.sources.models import Source, SourceRevision


def setup(client: TestClient) -> tuple[str, dict[str, str]]:
    csrf = sign_in(client)
    return str(client.get("/api/v1/profiles/me").json()["id"]), {"X-CSRF-Token": csrf}


def create_source(
    client: TestClient, profile: str, headers: dict[str, str], body: str = "Synthetic source"
):
    return client.post(
        "/api/v1/sources",
        json={
            "profile_id": profile,
            "kind": "simulated_comment",
            "title": "Synthetic context",
            "body": body,
        },
        headers=headers,
    )


def overview(client: TestClient) -> dict:
    response = client.get("/api/v1/data")
    assert response.status_code == 200, response.text
    return response.json()


def create_comparison(client: TestClient, profile: str, headers: dict[str, str], revision: int = 0):
    return client.post(
        "/api/v1/comparisons",
        json={
            "request_id": str(uuid4()),
            "profile_id": profile,
            "candidate_id": "alex-v1",
            "expected_candidate_revision": 1,
            "questionnaire_version": "core-v1",
            "expected_profile_revision": 1,
            "expected_answers_revision": revision,
        },
        headers=headers,
    )


def test_sources_examples_history_validation_and_physical_delete(
    client: TestClient, identity_url: str
) -> None:
    profile, headers = setup(client)
    example = client.get("/api/v1/sources/examples").json()[0]
    created = client.post(
        "/api/v1/sources",
        json={
            "profile_id": profile,
            "example_id": example["id"],
            **{k: v for k, v in example.items() if k not in {"id", "version"}},
        },
        headers=headers,
    )
    assert created.status_code == 201
    saved = created.json()
    assert saved["provenance"]["method"] == "example" and saved["revision"] == 1
    path = f"/api/v1/sources/{saved['id']}"
    body = "  A quote is not a belief.\nI disagree with it.  "
    updated = client.put(
        path, json={"expected_revision": 1, "title": "My edit", "body": body}, headers=headers
    )
    assert updated.status_code == 200
    assert updated.json()["body"] == body
    assert updated.json()["provenance"]["method"] == "manual_edit"
    assert updated.json()["provenance"]["based_on_revision"] == 1
    assert client.get(path + "?revision=1").json()["body"] == example["body"]
    history = client.get(path + "/revisions?limit=1").json()
    assert history["items"][0]["revision"] == history["next_before"] == 2
    assert client.get(path + "/revisions?before=2").json()["items"][0]["revision"] == 1
    assert (
        client.put(
            path,
            json={"expected_revision": 1, "title": "Stale", "body": "Stale edit"},
            headers=headers,
        ).status_code
        == 409
    )
    invalid = create_source(client, profile, headers, " ")
    assert invalid.status_code == 422 and "Synthetic context" not in invalid.text
    assert client.delete(path + "?expected_revision=1", headers=headers).status_code == 409
    engine = create_engine(identity_url, hide_parameters=True)
    try:
        with pytest.raises(DBAPIError), engine.begin() as tx:
            tx.execute(update(SourceRevision).values(data={}))
        assert client.delete(path + "?expected_revision=2", headers=headers).status_code == 204
        assert client.get(path).status_code == 404
        with Session(engine) as tx:
            assert tx.scalar(select(func.count()).select_from(SourceRevision)) == 0
    finally:
        engine.dispose()


def test_deduplication_and_sources_are_scoped_to_owner(client: TestClient) -> None:
    profile, headers = setup(client)
    saved = create_source(client, profile, headers, "  Café\n with friends. ").json()
    assert create_source(client, profile, headers, "Café with  friends.").status_code == 409
    assert create_source(client, profile, {}, "No CSRF").status_code == 403
    csrf = sign_in(client, "noah@example.com")
    other_headers = {"X-CSRF-Token": csrf}
    own = client.post(
        "/api/v1/profiles", json={"display_name": "Synthetic other"}, headers=other_headers
    ).json()
    assert client.get(f"/api/v1/sources?profile_id={profile}").status_code == 404
    assert client.get(f"/api/v1/sources/{saved['id']}").status_code == 404
    assert client.get(f"/api/v1/sources/{saved['id']}/revisions").status_code == 404
    assert (
        client.delete(
            f"/api/v1/sources/{saved['id']}?expected_revision=1", headers=other_headers
        ).status_code
        == 404
    )
    assert create_source(client, own["id"], other_headers, "Café with friends.").status_code == 201
    assert client.get("/api/v1/sources?profile_id=" + own["id"] + "&limit=99").status_code == 422


def test_concurrent_deduplication_and_real_quota(client: TestClient, identity_url: str) -> None:
    profile, headers = setup(client)

    def send(item: tuple[TestClient, str]) -> int:
        other, body = item
        return create_source(other, profile, headers, body).status_code

    with parallel_clients(client, identity_url) as peers, ThreadPoolExecutor(max_workers=2) as pool:
        assert sorted(pool.map(send, zip(peers, ["Duplicate", "Duplicate"], strict=True))) == [
            201,
            409,
        ]
        for index in range(48):
            assert (
                create_source(client, profile, headers, f"Synthetic item {index}").status_code
                == 201
            )
        assert sorted(pool.map(send, zip(peers, ["Last one", "Another one"], strict=True))) == [
            201,
            409,
        ]
    assert overview(client)["sources"] == 50
    page = client.get(f"/api/v1/sources?profile_id={profile}&limit=1").json()
    assert len(page["items"]) == 1 and page["next_after"]
    assert (
        len(
            client.get(f"/api/v1/sources?profile_id={profile}&after={page['next_after']}").json()[
                "items"
            ]
        )
        == 10
    )


def test_source_revision_budget_and_survey_prompt(client: TestClient) -> None:
    profile, headers = setup(client)
    source = client.post(
        "/api/v1/sources",
        json={
            "profile_id": profile,
            "kind": "survey",
            "title": "Survey",
            "body": "My own response",
            "survey_question": "What matters to you?",
        },
        headers=headers,
    ).json()
    path = f"/api/v1/sources/{source['id']}"
    assert (
        client.put(
            path,
            json={"expected_revision": 1, "title": "Survey", "body": "Missing prompt"},
            headers=headers,
        ).status_code
        == 422
    )
    for revision in range(1, 25):
        assert (
            client.put(
                path,
                json={
                    "expected_revision": revision,
                    "title": "Survey",
                    "body": f"Response revision {revision + 1}",
                    "survey_question": "What matters to you?",
                },
                headers=headers,
            ).status_code
            == 200
        )
    assert (
        client.put(
            path,
            json={
                "expected_revision": 25,
                "title": "Survey",
                "body": "Over budget",
                "survey_question": "What matters?",
            },
            headers=headers,
        ).status_code
        == 409
    )
    assert client.get(path).json()["revision"] == 25


def test_export_redaction_provenance_utf8_and_manifest(client: TestClient) -> None:
    profile, headers = setup(client)
    text = "PRIVATE-TEXT-Ćao-😀\nA fictional adult's context."
    source = create_source(client, profile, headers, text).json()
    path = f"/api/v1/questionnaires/core-v1/profiles/{profile}/answers"
    assert (
        client.put(
            path,
            json={
                "expected_revision": 0,
                "answers": [
                    {
                        "question_key": "healthy_relationship",
                        "self_state": "answered",
                        "self_text": text,
                    },
                    {
                        "question_key": "children",
                        "partner_mode": "selected",
                        "partner_choices": ["wants"],
                        "importance": 0,
                        "dealbreaker": False,
                        "note": text,
                    },
                ],
            },
            headers=headers,
        ).status_code
        == 200
    )
    assert create_comparison(client, profile, headers, 1).status_code == 200
    state = overview(client)
    request = {"profile_id": profile, "expected_data_revision": state["data_revision"]}
    response = client.post("/api/v1/exports", json=request, headers=headers)
    assert response.status_code == 200
    assert response.headers["content-type"].startswith("application/x-ndjson")
    assert response.headers["cache-control"] == "no-store"
    assert "attachment" in response.headers["content-disposition"]
    assert text.splitlines()[0] not in response.text
    assert profile not in response.text and source["id"] not in response.text
    assert "maya@example.com" not in response.text and "DemoOnly!2026" not in response.text
    records = [json.loads(line) for line in response.content.splitlines()]
    manifest = records.pop(0)
    assert manifest["record_count"] == len(records)
    assert (
        manifest["records_sha256"]
        == hashlib.sha256(response.content.split(b"\n", 1)[1]).hexdigest()
    )
    choices = next(row for row in records if row["type"] == "answers")["answers"]
    assert (
        len(choices) == 16 and choices[0]["importance"] == 0 and choices[0]["dealbreaker"] is False
    )
    assert "note" not in choices[0] and "self_text" not in choices[0]
    comparison = next(row for row in records if row["type"] == "comparison")
    assert (
        "findings" not in comparison["directions"][0]
        and "eligibility" not in comparison["directions"][0]
    )
    full = client.post("/api/v1/exports", json={**request, "include_text": True}, headers=headers)
    assert full.status_code == 200 and "PRIVATE-TEXT-Ćao-😀" in full.text
    assert not json.loads(response.content.splitlines()[0])["includes_text"]
    assert json.loads(full.content.splitlines()[0])["includes_text"]


def test_data_token_protects_purge_and_exports_from_stale_tabs(client: TestClient) -> None:
    profile, headers = setup(client)
    old = overview(client)
    source = create_source(client, profile, headers).json()
    state = overview(client)
    assert state["data_revision"] == old["data_revision"] + 1
    assert (
        client.delete(
            f"/api/v1/data/profiles/{profile}?expected_data_revision={old['data_revision']}",
            headers=headers,
        ).status_code
        == 409
    )
    assert (
        client.post(
            "/api/v1/exports",
            json={"profile_id": profile, "expected_data_revision": old["data_revision"]},
            headers=headers,
        ).status_code
        == 409
    )
    assert client.get(f"/api/v1/sources/{source['id']}").status_code == 200
    assert (
        client.post(
            "/api/v1/exports",
            json={
                "profile_id": profile,
                "expected_data_revision": state["data_revision"],
                "include_text": "false",
            },
            headers=headers,
        ).status_code
        == 422
    )
    assert (
        client.post(
            "/api/v1/exports",
            json={"profile_id": profile, "expected_data_revision": state["data_revision"]},
        ).status_code
        == 403
    )
    assert (
        client.delete(
            f"/api/v1/data/profiles/{profile}?expected_data_revision={state['data_revision']}"
        ).status_code
        == 403
    )


def test_questionnaire_purge_removes_history_and_derived_runs_but_keeps_sources(
    client: TestClient, identity_url: str
) -> None:
    profile, headers = setup(client)
    source = create_source(client, profile, headers).json()
    run = create_comparison(client, profile, headers).json()
    path = f"/api/v1/questionnaires/core-v1/profiles/{profile}/answers"
    assert (
        client.put(path, json={"expected_revision": 0, "answers": []}, headers=headers).status_code
        == 200
    )
    assert create_comparison(client, profile, headers, 1).status_code == 200
    state = overview(client)
    assert (
        client.delete(
            f"/api/v1/data/profiles/{profile}/questionnaires/core-v1?expected_data_revision={state['data_revision']}",
            headers=headers,
        ).status_code
        == 204
    )
    assert client.get(f"/api/v1/comparisons/{run['id']}").status_code == 404
    assert client.get(path).json()["revision"] == 0
    assert client.get(f"/api/v1/sources/{source['id']}").status_code == 200
    engine = create_engine(identity_url, hide_parameters=True)
    try:
        with Session(engine) as tx:
            assert tx.scalar(select(func.count()).select_from(AnswerRevision)) == 0
            assert tx.scalar(select(func.count()).select_from(AnswerSet)) == 0
            assert tx.scalar(select(func.count()).select_from(ComparisonRun)) == 0
    finally:
        engine.dispose()


def test_profile_purge_cascades_and_does_not_recreate_on_stale_requests(
    client: TestClient, identity_url: str
) -> None:
    profile, headers = setup(client)
    source = create_source(client, profile, headers).json()
    create_comparison(client, profile, headers)
    state = overview(client)
    assert (
        client.delete(
            f"/api/v1/data/profiles/{profile}?expected_data_revision={state['data_revision']}",
            headers=headers,
        ).status_code
        == 204
    )
    assert client.get("/api/v1/profiles/me").json() is None
    assert overview(client)["profile_id"] is None
    assert client.get(f"/api/v1/sources/{source['id']}").status_code == 404
    assert create_source(client, profile, headers, "Stale queued source").status_code == 404
    replacement = client.post(
        "/api/v1/profiles", json={"display_name": "Fresh fictional profile"}, headers=headers
    )
    assert replacement.status_code == 201 and replacement.json()["id"] != profile
    engine = create_engine(identity_url, hide_parameters=True)
    try:
        with Session(engine) as tx:
            assert tx.scalar(select(func.count()).select_from(SourceRevision)) == 0
            assert tx.scalar(select(func.count()).select_from(ComparisonRun)) == 0
            assert tx.scalar(select(func.count()).select_from(DemoCandidate)) == 3
    finally:
        engine.dispose()


def test_concurrent_profile_purge_and_source_write_cannot_leave_orphaned_data(
    client: TestClient, identity_url: str
) -> None:
    profile, headers = setup(client)
    state = overview(client)

    def request(item: tuple[TestClient, str]) -> int:
        other, action = item
        if action == "purge":
            return other.delete(
                f"/api/v1/data/profiles/{profile}?expected_data_revision={state['data_revision']}",
                headers=headers,
            ).status_code
        return create_source(other, profile, headers, "Concurrent source").status_code

    with parallel_clients(client, identity_url) as peers, ThreadPoolExecutor(max_workers=2) as pool:
        purge, write = pool.map(request, zip(peers, ["purge", "write"], strict=True))
    assert (purge, write) in {(204, 404), (409, 201)}
    engine = create_engine(identity_url, hide_parameters=True)
    try:
        with Session(engine) as tx:
            count = tx.scalar(select(func.count()).select_from(Source))
            assert count == (0 if purge == 204 else 1)
    finally:
        engine.dispose()


def test_new_migration_backfills_existing_profile_without_changing_its_data(
    client: TestClient,
) -> None:
    _, _ = setup(client)
    previous = client.get("/api/v1/profiles/me").json()
    config = Config(str(Path(__file__).resolve().parents[2] / "alembic.ini"))
    command.downgrade(config, "0004_comparisons")
    command.upgrade(config, "head")
    command.check(config)
    assert client.get("/api/v1/profiles/me").json() == previous
    assert overview(client)["data_revision"] == 1


def test_every_private_write_fences_an_older_purge_confirmation(client: TestClient) -> None:
    profile, headers = setup(client)
    state = overview(client)
    previous = state["data_revision"]
    source = create_source(client, profile, headers, "Epoch original").json()
    assert overview(client)["data_revision"] == previous + 1
    previous += 1
    assert (
        client.put(
            f"/api/v1/sources/{source['id']}",
            json={"expected_revision": 1, "title": "Edited", "body": "Epoch edit"},
            headers=headers,
        ).status_code
        == 200
    )
    assert overview(client)["data_revision"] == previous + 1
    previous += 1
    assert (
        client.delete(
            f"/api/v1/sources/{source['id']}?expected_revision=2", headers=headers
        ).status_code
        == 204
    )
    assert overview(client)["data_revision"] == previous + 1
    previous += 1
    path = f"/api/v1/questionnaires/core-v1/profiles/{profile}/answers"
    assert (
        client.put(path, json={"expected_revision": 0, "answers": []}, headers=headers).status_code
        == 200
    )
    assert overview(client)["data_revision"] == previous + 1
    previous += 1
    run = create_comparison(client, profile, headers, 1)
    assert run.status_code == 200 and overview(client)["data_revision"] == previous + 1
    previous += 1
    assert (
        client.put(
            f"/api/v1/profiles/{profile}",
            json={"display_name": "Changed profile", "expected_revision": 1},
            headers=headers,
        ).status_code
        == 200
    )
    assert overview(client)["data_revision"] == previous + 1
    assert (
        client.delete(
            f"/api/v1/data/profiles/{profile}?expected_data_revision={state['data_revision']}",
            headers=headers,
        ).status_code
        == 409
    )


def test_foreign_exports_and_profile_purge_are_denied(client: TestClient) -> None:
    profile, headers = setup(client)
    state = overview(client)
    csrf = sign_in(client, "noah@example.com")
    foreign_headers = {"X-CSRF-Token": csrf}
    assert (
        client.post(
            "/api/v1/exports",
            json={"profile_id": profile, "expected_data_revision": state["data_revision"]},
            headers=foreign_headers,
        ).status_code
        == 404
    )
    assert (
        client.delete(
            f"/api/v1/data/profiles/{profile}?expected_data_revision={state['data_revision']}",
            headers=foreign_headers,
        ).status_code
        == 404
    )
    assert overview(client)["profile_id"] is None
    sign_in(client)
    assert client.get("/api/v1/profiles/me").json()["id"] == profile


def test_duplicate_edit_rolls_back_history_and_data_token(client: TestClient) -> None:
    profile, headers = setup(client)
    create_source(client, profile, headers, "Duplicate destination")
    second = create_source(client, profile, headers, "Original second source").json()
    before = overview(client)
    changed = client.put(
        f"/api/v1/sources/{second['id']}",
        json={"expected_revision": 1, "title": "Different title", "body": "Duplicate destination"},
        headers=headers,
    )
    assert changed.status_code == 409
    assert overview(client) == before
    assert client.get(f"/api/v1/sources/{second['id']}").json()["revision"] == 1


def test_export_omits_results_after_candidate_access_is_revoked(
    client: TestClient, identity_url: str
) -> None:
    profile, headers = setup(client)
    assert create_comparison(client, profile, headers).status_code == 200
    state = overview(client)
    engine = create_engine(identity_url, hide_parameters=True)
    try:
        with engine.begin() as tx:
            tx.execute(
                update(DemoCandidate).where(DemoCandidate.id == "alex-v1").values(enabled=False)
            )
        response = client.post(
            "/api/v1/exports",
            json={"profile_id": profile, "expected_data_revision": state["data_revision"]},
            headers=headers,
        )
        assert response.status_code == 200
        assert all(
            json.loads(line)["type"] != "comparison" for line in response.content.splitlines()
        )
    finally:
        engine.dispose()


def test_invalid_saved_payload_is_sanitized_instead_of_echoing_private_values(
    client: TestClient, identity_url: str
) -> None:
    profile, _ = setup(client)
    engine = create_engine(identity_url, hide_parameters=True)
    try:
        with engine.begin() as tx:
            tx.execute(
                update(Profile)
                .where(Profile.id == UUID(profile))
                .values(data={"display_name": "PRIVATE-INVALID-PAYLOAD", "age": -1})
            )
        response = client.get("/api/v1/profiles/me")
        assert response.status_code == 503
        assert response.json()["error"]["code"] == "saved_data_invalid"
        assert "PRIVATE-INVALID-PAYLOAD" not in response.text
    finally:
        engine.dispose()
