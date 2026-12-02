import os
import sys
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from app.api.routes import router as api_router
from app.core.config import ROOT_DIR, get_settings
from app.services.storage import seed_example_data


def _resolve_frontend_dist() -> Path:
    override = os.environ.get("FRONTEND_DIST_DIR")
    if override:
        return Path(override)
    meipass = getattr(sys, "_MEIPASS", None)
    if meipass:
        return Path(meipass) / "frontend" / "dist"
    return ROOT_DIR / "frontend" / "dist"


def create_app() -> FastAPI:
    settings = get_settings()
    seed_example_data()
    app = FastAPI(
        title="GenAI Creative Studio API",
        description="Multi-model fal.ai image generation and iterative session DAG backend.",
        version="0.1.0",
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.mount(
        "/assets",
        StaticFiles(directory=str(settings.assets_dir)),
        name="assets",
    )
    app.include_router(api_router)

    dist_dir = _resolve_frontend_dist()
    index_file = dist_dir / "index.html"
    if dist_dir.is_dir() and index_file.is_file():
        static_dir = dist_dir / "static"
        if static_dir.is_dir():
            app.mount(
                "/static",
                StaticFiles(directory=str(static_dir)),
                name="frontend-static",
            )

        dist_root = dist_dir.resolve()

        @app.get("/{full_path:path}", include_in_schema=False)
        async def serve_spa(full_path: str) -> FileResponse:
            if full_path.startswith("api/") or full_path == "api" or full_path.startswith("assets/"):
                raise HTTPException(status_code=404, detail="Not found")
            candidate = (dist_root / full_path).resolve()
            if full_path and candidate.is_file() and candidate.is_relative_to(dist_root):
                return FileResponse(candidate)
            return FileResponse(index_file)

    return app


app = create_app()
