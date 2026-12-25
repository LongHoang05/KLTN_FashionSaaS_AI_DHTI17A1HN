from __future__ import annotations

from uuid import uuid4

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient

from app.main import app
from app.security import verify_internal_request

client = TestClient(app)


def test_internal_health_returns_ok() -> None:
    resp = client.get("/internal/health")
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "ok"
    assert body["mode"] == "self-hosted-oss"


def test_security_rejects_invalid_internal_key(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("X_INTERNAL_KEY", "test-secret-key")
    with pytest.raises(HTTPException) as exc:
        verify_internal_request(x_internal_key="wrong", x_tenant_id=str(uuid4()))
    assert exc.value.status_code == 401


def test_security_rejects_non_uuid_tenant_id(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("X_INTERNAL_KEY", "test-secret-key")
    with pytest.raises(HTTPException) as exc:
        verify_internal_request(x_internal_key="test-secret-key", x_tenant_id="not-a-uuid")
    assert exc.value.status_code == 400


def test_security_accepts_valid_headers(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("X_INTERNAL_KEY", "test-secret-key")
    tenant_id = uuid4()
    corr_id = uuid4()
    ctx = verify_internal_request(
        x_internal_key="test-secret-key",
        x_tenant_id=str(tenant_id),
        x_correlation_id=str(corr_id),
    )
    assert ctx.tenant_id == tenant_id
    assert ctx.correlation_id == corr_id
