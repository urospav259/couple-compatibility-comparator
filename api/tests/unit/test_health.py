from fastapi.testclient import TestClient

from compatibility_lab.config import Settings
from compatibility_lab.main import create_app


def test_liveness_does_not_require_a_database() -> None:
    settings = Settings(database_url="postgresql+psycopg://unused@127.0.0.1:1/unused")
    with TestClient(create_app(settings)) as client:
        response = client.get("/api/v1/health")
        assert response.status_code == 200
        assert response.json() == {"status": "ok"}
        assert response.headers["X-Request-ID"]


def test_readiness_failure_is_safe_and_correlated() -> None:
    settings = Settings(database_url="postgresql+psycopg://private:secret@127.0.0.1:1/unused")
    with TestClient(create_app(settings)) as client:
        response = client.get("/api/v1/health/ready")
        assert response.status_code == 503
        assert response.json()["error"]["code"] == "service_unavailable"
        assert response.json()["error"]["request_id"] == response.headers["X-Request-ID"]
        assert "secret" not in response.text
        assert "private" not in response.text


def test_unknown_route_uses_error_contract() -> None:
    settings = Settings(database_url="postgresql+psycopg://unused/unused")
    with TestClient(create_app(settings)) as client:
        response = client.get("/api/v1/missing")
        assert response.status_code == 404
        assert response.json()["error"]["code"] == "not_found"


def test_validation_contract_does_not_echo_login_values() -> None:
    settings = Settings(database_url="postgresql+psycopg://unused/unused")
    with TestClient(create_app(settings)) as client:
        response = client.post(
            "/api/v1/session/login",
            json={"email": "private-invalid-value", "password": "private-secret-value" * 20},
        )
        assert response.status_code == 422
        assert response.json()["error"]["code"] == "validation_error"
        assert response.json()["error"]["fields"]
        assert "private-invalid-value" not in response.text
        assert "private-secret-value" not in response.text
        contract = client.get("/api/openapi.json").json()
        schema = contract["paths"]["/api/v1/session/login"]["post"]["responses"]["422"]["content"][
            "application/json"
        ]["schema"]
        assert schema["$ref"].endswith("/ErrorEnvelope")
