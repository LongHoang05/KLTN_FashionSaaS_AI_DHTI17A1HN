from fastapi import APIRouter, Depends

from app.security import verify_internal_request

router = APIRouter(
    prefix="/internal/analytics",
    tags=["Analytics CPU"],
    dependencies=[Depends(verify_internal_request)],
)
