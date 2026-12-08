from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta

from conftest import parallel_clients, sign_in
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select, update
from sqlalchemy.orm import Session

from compatibility_lab.config import Settings
from compatibility_lab.identity.http import COOKIE_NAME
from compatibility_lab.identity.models import Account, AuthSession
from compatibility_lab.identity.service import fingerprint
from compatibility_lab.main import create_app
from compatibility_lab.seed import seed_demo


def test_csrf_cookie_rotation_and_logout_revocation(client: TestClient, identity_url: str) -> None:
    anon = client.get("/api/v1/session")
    old_cookie = client.cookies.get(COOKIE_NAME)
    assert anon.json()["user"] is None
    assert anon.headers["cache-control"] == "no-store"
    assert "HttpOnly" in anon.headers["set-cookie"]
    assert "SameSite=lax" in anon.headers["set-cookie"]
    assert "Path=/api/v1" in anon.headers["set-cookie"]
    assert (
        client.post(
            "/api/v1/session/login", json={"email": "maya@example.com", "password": "DemoOnly!2026"}
        ).status_code
        == 403
    )
    csrf = sign_in(client)
    token = client.cookies.get(COOKIE_NAME)
    assert token and token != old_cookie
    assert csrf != anon.json()["csrf_token"]
    engine = create_engine(identity_url)
    try:
        with Session(engine) as tx:
            assert tx.scalar(
                select(AuthSession).where(AuthSession.token_hash == fingerprint(token))
            )
            assert tx.scalar(select(AuthSession).where(AuthSession.token_hash == token)) is None
        response = client.post("/api/v1/session/logout", headers={"X-CSRF-Token": csrf})
        assert response.json()["user"] is None
        with TestClient(
            create_app(Settings(database_url=identity_url)), base_url="http://127.0.0.1:8000"
        ) as old:
            old.cookies.set(COOKIE_NAME, token, path="/api/v1")
            assert old.get("/api/v1/profiles/me").status_code == 401
    finally:
        engine.dispose()


def test_cross_origin_and_foreign_csrf_are_rejected(client: TestClient) -> None:
    csrf = sign_in(client)
    profile = client.get("/api/v1/profiles/me").json()
    payload = {k: v for k, v in profile.items() if k not in {"id", "revision"}}
    payload["expected_revision"] = profile["revision"]
    url = f"/api/v1/profiles/{profile['id']}"
    assert (
        client.put(
            url, json=payload, headers={"Origin": "https://attacker.example", "X-CSRF-Token": csrf}
        ).status_code
        == 403
    )
    assert (
        client.put(url, json=payload, headers={"X-CSRF-Token": "чужой".encode()}).status_code == 403
    )
    assert (
        client.put(url, json=payload, headers={"X-CSRF-Token": "different-session"}).status_code
        == 403
    )
    assert client.get("/api/v1/profiles/me").json() == profile


def test_failed_logins_are_persistently_limited(client: TestClient) -> None:
    csrf = client.get("/api/v1/session").json()["csrf_token"]
    for _ in range(5):
        response = client.post(
            "/api/v1/session/login",
            json={"email": "unknown@example.com", "password": "wrong"},
            headers={"X-CSRF-Token": csrf},
        )
        assert response.status_code == 401
        assert response.json()["error"]["code"] == "invalid_credentials"
    response = client.post(
        "/api/v1/session/login",
        json={"email": "unknown@example.com", "password": "wrong"},
        headers={"X-CSRF-Token": csrf},
    )
    assert response.status_code == 429
    assert response.headers["Retry-After"] == "900"


def test_empty_profile_setup_and_workspace_isolation(client: TestClient) -> None:
    sign_in(client)
    mayas_profile = client.get("/api/v1/profiles/me").json()
    csrf = sign_in(client, "noah@example.com")
    assert client.get("/api/v1/profiles/me").json() is None
    response = client.post(
        "/api/v1/profiles",
        json={
            "display_name": "Noah",
            "withheld_fields": ["orientation"],
            "preferences": {"gender_mode": "any"},
        },
        headers={"X-CSRF-Token": csrf},
    )
    assert response.status_code == 201
    assert response.json()["orientation"] is None
    assert response.json()["withheld_fields"] == ["orientation"]
    assert response.json()["preferences"]["gender_mode"] == "any"
    assert response.json()["preferences"]["age_mode"] == "unknown"
    assert (
        client.post(
            "/api/v1/profiles", json={"display_name": "Duplicate"}, headers={"X-CSRF-Token": csrf}
        ).status_code
        == 409
    )
    url = f"/api/v1/profiles/{mayas_profile['id']}"
    assert client.get(url).status_code == 404
    assert (
        client.put(
            url,
            json={"display_name": "Stolen", "expected_revision": 1},
            headers={"X-CSRF-Token": csrf},
        ).status_code
        == 404
    )
    assert (
        client.post(
            "/api/v1/profiles",
            json={"display_name": "Spoof", "workspace_id": "spoof"},
            headers={"X-CSRF-Token": csrf},
        ).status_code
        == 422
    )


def test_stale_and_concurrent_updates_do_not_overwrite(
    client: TestClient, identity_url: str
) -> None:
    csrf = sign_in(client)
    profile = client.get("/api/v1/profiles/me").json()
    url = f"/api/v1/profiles/{profile['id']}"

    def save(item: tuple[TestClient, str]) -> int:
        other, name = item
        return other.put(
            url,
            json={"display_name": name, "expected_revision": profile["revision"]},
            headers={"X-CSRF-Token": csrf},
        ).status_code

    with parallel_clients(client, identity_url) as peers, ThreadPoolExecutor(max_workers=2) as pool:
        assert sorted(pool.map(save, zip(peers, ["First edit", "Second edit"], strict=True))) == [
            200,
            409,
        ]
    saved = client.get(url).json()
    assert saved["revision"] == profile["revision"] + 1
    assert saved["display_name"] in {"First edit", "Second edit"}
    assert (
        client.put(
            url,
            json={"display_name": "Stale", "expected_revision": profile["revision"]},
            headers={"X-CSRF-Token": csrf},
        ).status_code
        == 409
    )
    assert client.get(url).json() == saved
    assert seed_demo(Settings(database_url=identity_url)) == 0
    assert client.get(url).json() == saved


def test_expired_and_deactivated_sessions_cannot_read_private_data(
    client: TestClient, identity_url: str
) -> None:
    sign_in(client)
    token = client.cookies.get(COOKIE_NAME)
    engine = create_engine(identity_url)
    try:
        with Session(engine) as tx, tx.begin():
            tx.execute(
                update(AuthSession)
                .where(AuthSession.token_hash == fingerprint(token))
                .values(expires_at=datetime.now(UTC) - timedelta(seconds=1))
            )
        assert client.get("/api/v1/profiles/me").status_code == 401
        assert client.get("/api/v1/session").json()["user"] is None
        sign_in(client)
        with Session(engine) as tx, tx.begin():
            tx.execute(
                update(Account).where(Account.email == "maya@example.com").values(active=False)
            )
        assert client.get("/api/v1/profiles/me").status_code == 401
        assert client.get("/api/v1/session").json()["user"] is None
    finally:
        engine.dispose()


def test_account_context_protects_an_old_tab_after_switch(client: TestClient) -> None:
    sign_in(client)
    old_account = client.headers["X-Account-ID"]
    csrf = sign_in(client, "noah@example.com")
    new_account = client.headers["X-Account-ID"]
    assert client.get("/api/v1/profiles/me").json() is None
    client.headers["X-Account-ID"] = old_account
    response = client.post(
        "/api/v1/profiles", json={"display_name": "Old tab"}, headers={"X-CSRF-Token": csrf}
    )
    assert response.status_code == 409
    assert response.json()["error"]["code"] == "session_changed"
    client.headers["X-Account-ID"] = new_account
    assert client.get("/api/v1/profiles/me").json() is None
    del client.headers["X-Account-ID"]
    assert client.get("/api/v1/profiles/me").status_code == 400


def test_two_creates_cannot_duplicate_the_same_profile(
    client: TestClient, identity_url: str
) -> None:
    csrf = sign_in(client, "noah@example.com")

    def create(item: tuple[TestClient, str]) -> int:
        other, name = item
        return other.post(
            "/api/v1/profiles", json={"display_name": name}, headers={"X-CSRF-Token": csrf}
        ).status_code

    with parallel_clients(client, identity_url) as peers, ThreadPoolExecutor(max_workers=2) as pool:
        assert sorted(pool.map(create, zip(peers, ["First", "Second"], strict=True))) == [201, 409]
