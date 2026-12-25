from __future__ import annotations

import hmac
import os
from dataclasses import dataclass
from uuid import UUID

from fastapi import Header, HTTPException, status


@dataclass(frozen=True)
class InternalRequestContext:
    tenant_id: UUID
    correlation_id: UUID | None = None


def verify_internal_request(
    x_internal_key: str | None = Header(default=None, alias="X-Internal-Key"),
    x_tenant_id: str | None = Header(default=None, alias="X-Tenant-Id"),
    x_correlation_id: str | None = Header(default=None, alias="X-Correlation-Id"),
) -> InternalRequestContext:
    """Validate internal NestJS -> FastAPI headers per DOC-10 (openapi-internal-ai.yaml)."""
    expected_key = os.getenv("X_INTERNAL_KEY", "")
    if (
        not expected_key
        or not x_internal_key
        or not hmac.compare_digest(x_internal_key, expected_key)
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "INTERNAL_KEY_INVALID", "message": "Invalid or missing X-Internal-Key"},
        )

    if not x_tenant_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "VALIDATION_ERROR", "message": "Missing X-Tenant-Id header"},
        )

    try:
        tenant_uuid = UUID(x_tenant_id)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "VALIDATION_ERROR", "message": "X-Tenant-Id must be a valid UUID"},
        ) from exc

    correlation_uuid: UUID | None = None
    if x_correlation_id:
        try:
            correlation_uuid = UUID(x_correlation_id)
        except ValueError as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={
                    "code": "VALIDATION_ERROR",
                    "message": "X-Correlation-Id must be a valid UUID",
                },
            ) from exc

    return InternalRequestContext(tenant_id=tenant_uuid, correlation_id=correlation_uuid)
