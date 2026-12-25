from __future__ import annotations

from fastapi import FastAPI

from analytics_cpu.router import router as analytics_router
from embeddings.router import router as embeddings_router
from local_tools.router import router as local_tools_router
from media_pipeline.router import router as media_router
from rag_engine.router import router as rag_router

app = FastAPI(
    title="AI & Analytics Service — Internal API (FastAPI)",
    version="1.0.0",
    docs_url="/internal/docs",
    openapi_url="/internal/openapi.json",
)


@app.get("/internal/health", tags=["Health"])
def internal_health() -> dict[str, object]:
    """Liveness stub per DOC-10 openapi-internal-ai.yaml (public within Docker app_net)."""
    return {
        "status": "ok",
        "service": "ai",
        "mode": "self-hosted-oss",
        "modules": [
            "media_pipeline",
            "embeddings",
            "rag_engine",
            "local_tools",
            "analytics_cpu",
        ],
    }


app.include_router(media_router)
app.include_router(embeddings_router)
app.include_router(rag_router)
app.include_router(local_tools_router)
app.include_router(analytics_router)
