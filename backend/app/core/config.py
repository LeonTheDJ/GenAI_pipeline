import os
import sys
from pathlib import Path
from typing import Optional
from pydantic_settings import BaseSettings, SettingsConfigDict


BACKEND_DIR = Path(__file__).resolve().parents[2]
ROOT_DIR = BACKEND_DIR.parent


def _default_user_data_dir() -> Path:
    if sys.platform == "win32":
        base = Path(os.environ.get("LOCALAPPDATA") or Path.home() / "AppData" / "Local")
    elif sys.platform == "darwin":
        base = Path.home() / "Library" / "Application Support"
    else:
        base = Path(os.environ.get("XDG_DATA_HOME") or Path.home() / ".local" / "share")
    return base / "GenAIStudio" / "data"


def _resolve_data_dir() -> Path:
    override = os.environ.get("GENAI_DATA_DIR")
    if override:
        return Path(override)
    if getattr(sys, "frozen", False):
        return _default_user_data_dir()
    return BACKEND_DIR / "data"


class Settings(BaseSettings):
    fal_key: str = ""
    mirror_remote_images: bool = True
    max_upload_bytes: int = 10 * 1024 * 1024  # 10 MB
    cors_origins: list[str] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
    ]

    model_config = SettingsConfigDict(
        env_file=(
            str(ROOT_DIR / ".env"),
            str(BACKEND_DIR / ".env"),
            str(_resolve_data_dir() / ".env"),
        ),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def data_dir(self) -> Path:
        path = _resolve_data_dir()
        path.mkdir(parents=True, exist_ok=True)
        return path

    @property
    def sessions_dir(self) -> Path:
        path = self.data_dir / "sessions"
        path.mkdir(parents=True, exist_ok=True)
        return path

    @property
    def assets_dir(self) -> Path:
        path = self.data_dir / "assets"
        path.mkdir(parents=True, exist_ok=True)
        return path


_cached_settings: Optional[Settings] = None
_cached_env_mtimes: tuple[int, int] = (-1, -1)


def _current_env_mtimes() -> tuple[int, int]:
    root_env = ROOT_DIR / ".env"
    backend_env = BACKEND_DIR / ".env"
    m1 = root_env.stat().st_mtime_ns if root_env.exists() else 0
    m2 = backend_env.stat().st_mtime_ns if backend_env.exists() else 0
    return (m1, m2)


def _clear_cache() -> None:
    global _cached_settings, _cached_env_mtimes
    _cached_settings = None
    _cached_env_mtimes = (-1, -1)


def get_settings() -> Settings:
    global _cached_settings, _cached_env_mtimes
    mtimes = _current_env_mtimes()
    if _cached_settings is None or mtimes != _cached_env_mtimes:
        _cached_settings = Settings()
        _cached_env_mtimes = mtimes
    return _cached_settings


get_settings.cache_clear = _clear_cache  # type: ignore[attr-defined]
