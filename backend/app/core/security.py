from typing import Literal, Optional
from fastapi import Header, HTTPException, status
from pydantic import BaseModel
from app.core.config import get_settings


PLACEHOLDER_VALUES = {"", "your_fal_api_key_here", "changeme", "replace_me"}


class KeyStatusResponse(BaseModel):
    configured: bool
    source: Literal["ui_override", "env", "missing"]
    masked_preview: Optional[str] = None
    video_endpoints_blocked: bool = True


def normalize_fal_key(raw: Optional[str]) -> str:
    """Strip whitespace, surrounding quotes, and accidental FAL_KEY=/Key prefixes."""
    if not raw:
        return ""
    cleaned = raw.strip()
    if cleaned.upper().startswith("FAL_KEY="):
        cleaned = cleaned[len("FAL_KEY="):].strip()
    if len(cleaned) >= 2 and cleaned[0] == cleaned[-1] and cleaned[0] in {'"', "'"}:
        cleaned = cleaned[1:-1].strip()
    lower = cleaned.lower()
    if lower.startswith("key "):
        cleaned = cleaned[4:].strip()
    elif lower.startswith("bearer "):
        cleaned = cleaned[7:].strip()
    if len(cleaned) >= 2 and cleaned[0] == cleaned[-1] and cleaned[0] in {'"', "'"}:
        cleaned = cleaned[1:-1].strip()
    return cleaned


def has_valid_fal_key_format(key: str) -> bool:
    """Check whether a normalized fal.ai key matches the expected key_id:key_secret structure."""
    if ":" not in key or any(ch.isspace() for ch in key):
        return False
    key_id, key_secret = key.split(":", 1)
    return bool(key_id.strip()) and bool(key_secret.strip())


def _is_usable_key(raw: Optional[str]) -> bool:
    cleaned = normalize_fal_key(raw)
    return bool(cleaned) and cleaned.lower() not in PLACEHOLDER_VALUES


def mask_api_key(key: str) -> str:
    cleaned = normalize_fal_key(key)
    if len(cleaned) <= 8:
        return "••••"
    return f"{cleaned[:4]}••••{cleaned[-4:]}"


def inspect_key_status(x_fal_key: Optional[str] = None) -> KeyStatusResponse:
    settings = get_settings()
    if _is_usable_key(x_fal_key):
        cleaned = normalize_fal_key(x_fal_key)
        return KeyStatusResponse(
            configured=True,
            source="ui_override",
            masked_preview=mask_api_key(cleaned),
        )
    if _is_usable_key(settings.fal_key):
        cleaned = normalize_fal_key(settings.fal_key)
        return KeyStatusResponse(
            configured=True,
            source="env",
            masked_preview=mask_api_key(cleaned),
        )
    return KeyStatusResponse(
        configured=False,
        source="missing",
        masked_preview=None,
    )


def resolve_fal_key(
    x_fal_key: Optional[str] = Header(default=None, alias="X-Fal-Key"),
) -> str:
    if _is_usable_key(x_fal_key):
        return normalize_fal_key(x_fal_key)

    settings = get_settings()
    if _is_usable_key(settings.fal_key):
        return normalize_fal_key(settings.fal_key)

    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail=(
            "No valid fal.ai API key configured. Provide a key in the UI API Key Settings "
            "or set FAL_KEY in backend/.env."
        ),
    )
