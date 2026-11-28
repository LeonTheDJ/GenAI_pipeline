from typing import Literal, Optional
from fastapi import Header, HTTPException, status
from pydantic import BaseModel
from app.core.config import get_settings


PLACEHOLDER_VALUES = {"", "your_fal_api_key_here", "changeme", "replace_me"}


class KeyStatusResponse(BaseModel):
    configured: bool
    source: Literal["ui_override", "env", "missing"]
    masked_preview: Optional[str] = None
    copilot_enabled: bool = False
    video_endpoints_blocked: bool = True


def _is_usable_key(raw: Optional[str]) -> bool:
    if not raw:
        return False
    cleaned = raw.strip()
    return bool(cleaned) and cleaned.lower() not in PLACEHOLDER_VALUES


def mask_api_key(key: str) -> str:
    cleaned = key.strip()
    if len(cleaned) <= 8:
        return "••••"
    return f"{cleaned[:4]}••••{cleaned[-4:]}"


def inspect_key_status(x_fal_key: Optional[str] = None) -> KeyStatusResponse:
    settings = get_settings()
    if _is_usable_key(x_fal_key):
        assert x_fal_key is not None
        return KeyStatusResponse(
            configured=True,
            source="ui_override",
            masked_preview=mask_api_key(x_fal_key),
            copilot_enabled=settings.copilot_enabled,
        )
    if _is_usable_key(settings.fal_key):
        return KeyStatusResponse(
            configured=True,
            source="env",
            masked_preview=mask_api_key(settings.fal_key),
            copilot_enabled=settings.copilot_enabled,
        )
    return KeyStatusResponse(
        configured=False,
        source="missing",
        masked_preview=None,
        copilot_enabled=settings.copilot_enabled,
    )


def resolve_fal_key(
    x_fal_key: Optional[str] = Header(default=None, alias="X-Fal-Key"),
) -> str:
    if _is_usable_key(x_fal_key):
        assert x_fal_key is not None
        return x_fal_key.strip()

    settings = get_settings()
    if _is_usable_key(settings.fal_key):
        return settings.fal_key.strip()

    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail=(
            "No valid fal.ai API key configured. Provide a key in the UI API Key Settings "
            "or set FAL_KEY in backend/.env."
        ),
    )
