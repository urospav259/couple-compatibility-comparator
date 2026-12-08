from concurrent.futures import ThreadPoolExecutor
from importlib.resources import files
from uuid import uuid4

import pytest
from conftest import parallel_clients, sign_in
from fastapi.testclient import TestClient
from pydantic import TypeAdapter
from sqlalchemy import create_engine, delete, func, select, update
from sqlalchemy.exc import DBAPIError
from sqlalchemy.orm import Session

from compatibility_lab.compatibility.models import ComparisonRun, DemoCandidate
from compatibility_lab.compatibility.schemas import CandidateData
from compatibility_lab.profiles.models import Profile
from compatibility_lab.questionnaires.models import AnswerRevision
from compatibility_lab.questionnaires.rules import validate_answers
from compatibility_lab.questionnaires.schemas import Definition


def setup(client: TestClient) -> tuple[dict[str, object], dict[str, str]]:
    csrf = sign_in(client)
    profile = client.get("/api/v1/profiles/me").json()
    return dict(
        request_id=str(uuid4()),
        profile_id=profile["id"],
        candidate_id="alex-v1",
        questionnaire_version="core-v1",
        expected_profile_revision=profile["revision"],
        expected_answers_revision=0,
        expected_candidate_revision=1,
    ), {"X-CSRF-Token": csrf}


def test_candidates_are_published_fixtures_not_private_accounts(client: TestClient) -> None:
    setup(client)
    page = client.get("/api/v1/comparisons/candidates?limit=1").json()
    assert len(page["items"]) == 1 and page["next_after"] == "alex-v1"
    assert (
        client.get("/api/v1/comparisons/candidates?after=alex-v1").json()["items"][0]["id"]
        == "sam-v1"
    )
    fixtures = TypeAdapter(list[CandidateData]).validate_json(
        files("compatibility_lab.compatibility").joinpath("candidates_v1.json").read_text()
    )
    for candidate in fixtures:
        actual = client.get(f"/api/v1/comparisons/candidates/{candidate.id}")
        assert actual.status_code == 200
        parsed = CandidateData.model_validate(actual.json()["candidate"])
        assert parsed.profile == candidate.profile
        definition = Definition.model_validate(actual.json()["definition"])
        assert parsed.answers == validate_answers(definition, candidate.answers)
    assert client.get("/api/v1/comparisons/candidates/maya@example.com").status_code == 404
    assert client.get("/api/v1/comparisons/candidates?limit=1000").status_code == 422


def test_result_is_reproducible_stale_and_requires_fresh_inputs(client: TestClient) -> None:
    payload, headers = setup(client)
    response = client.post("/api/v1/comparisons", json=payload, headers=headers)
    assert response.status_code == 200
    saved = response.json()
    assert not saved["stale"]
    assert saved["result"]["rule_version"] == "core-rules-v1"
    assert saved["result"]["directions"][0]["status"] == "insufficient_data"
    assert client.get(f"/api/v1/comparisons/{saved['id']}").json() == saved
    # Retrying the same request has no duplicate side effect.
    assert client.post("/api/v1/comparisons", json=payload, headers=headers).json() == saved
    profile = client.get("/api/v1/profiles/me").json()
    profile_id = profile.pop("id")
    revision = profile.pop("revision")
    profile["display_name"] = "Updated synthetic adult"
    client.put(
        f"/api/v1/profiles/{profile_id}",
        json={**profile, "expected_revision": revision},
        headers=headers,
    )
    stale = client.get(f"/api/v1/comparisons/{saved['id']}").json()
    assert stale["stale"] and stale["result"] == saved["result"]
    assert (
        client.post(
            "/api/v1/comparisons", json={**payload, "request_id": str(uuid4())}, headers=headers
        ).status_code
        == 409
    )
    assert (
        client.post(
            "/api/v1/comparisons", json={**payload, "candidate_id": "sam-v1"}, headers=headers
        ).status_code
        == 409
    )
    fresh = client.post(
        "/api/v1/comparisons",
        json={**payload, "request_id": str(uuid4()), "expected_profile_revision": 2},
        headers=headers,
    )
    assert fresh.status_code == 200 and not fresh.json()["stale"]


def test_answer_revisions_and_evidence_preserve_the_original_result(client: TestClient) -> None:
    payload, headers = setup(client)
    path = f"/api/v1/questionnaires/core-v1/profiles/{payload['profile_id']}/answers"
    client.put(
        path,
        json={
            "expected_revision": 0,
            "answers": [
                {
                    "question_key": "children",
                    "partner_mode": "selected",
                    "partner_choices": ["does_not_want"],
                    "importance": 3,
                    "dealbreaker": True,
                }
            ],
        },
        headers=headers,
    )
    saved = client.post(
        "/api/v1/comparisons", json={**payload, "expected_answers_revision": 1}, headers=headers
    ).json()
    finding = next(
        f for f in saved["result"]["directions"][0]["findings"] if f["key"] == "children"
    )
    assert finding["status"] == "dealbreaker" and finding["observed"] == "Would like children"
    assert saved["result"]["eligibility"] == "ineligible"
    client.put(path, json={"expected_revision": 1, "answers": []}, headers=headers)
    assert client.get(f"/api/v1/comparisons/{saved['id']}").json()["stale"]
    assert client.get(f"/api/v1/comparisons/{saved['id']}").json()["result"] == saved["result"]


def test_auth_csrf_scope_and_unsupported_editions(client: TestClient) -> None:
    payload, headers = setup(client)
    assert client.post("/api/v1/comparisons", json=payload).status_code == 403
    assert (
        client.post(
            "/api/v1/comparisons",
            json={**payload, "questionnaire_version": "core-v2"},
            headers=headers,
        ).status_code
        == 409
    )
    assert (
        client.post(
            "/api/v1/comparisons", json={**payload, "profile_id": str(uuid4())}, headers=headers
        ).status_code
        == 404
    )
    saved = client.post("/api/v1/comparisons", json=payload, headers=headers).json()
    csrf = sign_in(client, "noah@example.com")
    assert client.get(f"/api/v1/comparisons/{saved['id']}").status_code == 404
    assert (
        client.post("/api/v1/comparisons", json=payload, headers={"X-CSRF-Token": csrf}).status_code
        == 404
    )


def test_idempotency_under_concurrency(client: TestClient, identity_url: str) -> None:
    payload, headers = setup(client)

    def send(other: TestClient) -> str:
        response = other.post("/api/v1/comparisons", json=payload, headers=headers)
        assert response.status_code == 200
        return str(response.json()["id"])

    with parallel_clients(client, identity_url) as peers, ThreadPoolExecutor(max_workers=2) as pool:
        assert len(set(pool.map(send, peers))) == 1


def test_revocation_immutability_and_profile_purge(client: TestClient, identity_url: str) -> None:
    payload, headers = setup(client)
    saved = client.post("/api/v1/comparisons", json=payload, headers=headers).json()
    engine = create_engine(identity_url, hide_parameters=True)
    try:
        with pytest.raises(DBAPIError), engine.begin() as tx:
            tx.execute(update(ComparisonRun).values(result={}))
        with pytest.raises(DBAPIError), engine.begin() as tx:
            tx.execute(update(DemoCandidate).values(data={}))
        with engine.begin() as tx:
            tx.execute(
                update(DemoCandidate).where(DemoCandidate.id == "alex-v1").values(enabled=False)
            )
        assert client.get(f"/api/v1/comparisons/{saved['id']}").status_code == 404
        assert client.get("/api/v1/comparisons/candidates/alex-v1").status_code == 404
        assert client.post("/api/v1/comparisons", json=payload, headers=headers).status_code == 404
        with Session(engine) as tx, tx.begin():
            tx.execute(delete(Profile))
        with Session(engine) as tx:
            assert tx.scalar(select(func.count()).select_from(ComparisonRun)) == 0
    finally:
        engine.dispose()


def test_deleted_source_revision_revokes_saved_result(
    client: TestClient, identity_url: str
) -> None:
    payload, headers = setup(client)
    path = f"/api/v1/questionnaires/core-v1/profiles/{payload['profile_id']}/answers"
    assert (
        client.put(path, json={"expected_revision": 0, "answers": []}, headers=headers).status_code
        == 200
    )
    payload["expected_answers_revision"] = 1
    response = client.post("/api/v1/comparisons", json=payload, headers=headers)
    assert response.status_code == 200
    saved = response.json()
    assert (
        client.put(path, json={"expected_revision": 1, "answers": []}, headers=headers).status_code
        == 200
    )
    engine = create_engine(identity_url, hide_parameters=True)
    try:
        with engine.begin() as tx:
            tx.execute(delete(AnswerRevision).where(AnswerRevision.revision == 1))
        assert client.get(path).json()["revision"] == 2
        assert client.get(f"/api/v1/comparisons/{saved['id']}").status_code == 404
        assert client.post("/api/v1/comparisons", json=payload, headers=headers).status_code == 404
    finally:
        engine.dispose()
