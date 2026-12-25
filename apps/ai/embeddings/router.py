from fastapi import APIRouter, Depends

from app.security import verify_internal_request

router = APIRouter(
    prefix="/internal/embeddings",
    tags=["Embeddings"],
    dependencies=[Depends(verify_internal_request)],
)
