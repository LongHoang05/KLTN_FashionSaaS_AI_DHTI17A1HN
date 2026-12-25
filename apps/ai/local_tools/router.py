from fastapi import APIRouter, Depends

from app.security import verify_internal_request

router = APIRouter(
    prefix="/internal/tools",
    tags=["Local Tools"],
    dependencies=[Depends(verify_internal_request)],
)
