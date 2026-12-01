import io
from typing import Any
from fal_client import AsyncClient
from PIL import Image
from app.services.storage import session_storage

UPSCALE_MODELS: dict[str, dict[str, Any]] = {
    "fal-ai/esrgan": {
        "name": "Real-ESRGAN (Medium)",
        "cost_eur": 0.002,
        "tier": "budget",
        "max_scale": 4.0,
    },
    "fal-ai/aura-sr": {
        "name": "AuraSR v2 (Fast 4x)",
        "cost_eur": 0.004,
        "tier": "budget",
        "max_scale": 4.0,
    },
    "fal-ai/seedvr/upscale/image": {
        "name": "SeedVR2 (High)",
        "cost_eur": 0.015,
        "tier": "studio",
        "max_scale": 4.0,
    },
    "fal-ai/clarity-upscaler": {
        "name": "Clarity Upscaler (Creative)",
        "cost_eur": 0.03,
        "tier": "studio",
        "max_scale": 4.0,
    },
}

DEFAULT_UPSCALE_MODEL = "fal-ai/esrgan"
MAX_UPSCALE_FACTOR = 4.0


def _build_upscale_arguments(
    model_id: str,
    resolved_source_image: str,
    scale_factor: float,
) -> dict[str, Any]:
    if model_id == "fal-ai/esrgan":
        return {
            "image_url": resolved_source_image,
            "scale": round(scale_factor, 2),
            "output_format": "png",
        }
    if model_id == "fal-ai/aura-sr":
        return {
            "image_url": resolved_source_image,
            "upscaling_factor": 4,
        }
    if model_id == "fal-ai/seedvr/upscale/image":
        return {
            "image_url": resolved_source_image,
            "upscale_mode": "factor",
            "upscale_factor": round(scale_factor, 2),
            "output_format": "png",
        }
    if model_id == "fal-ai/clarity-upscaler":
        return {
            "image_url": resolved_source_image,
            "upscale_factor": round(scale_factor, 2),
            "enable_safety_checker": True,
        }
    raise ValueError(f"Unsupported upscale model '{model_id}'.")


def _extract_remote_url(raw: dict[str, Any], model_id: str) -> str:
    image_obj = raw.get("image")
    if isinstance(image_obj, dict) and image_obj.get("url"):
        return str(image_obj["url"])
    if isinstance(image_obj, str) and image_obj:
        return image_obj
    images = raw.get("images")
    if isinstance(images, list) and images:
        first = images[0]
        if isinstance(first, dict) and first.get("url"):
            return str(first["url"])
        if isinstance(first, str) and first:
            return first
    raise RuntimeError(f"Unexpected {model_id} response: {raw}")


async def upscale_image_fal(
    source_bytes: bytes,
    resolved_source_image: str,
    api_key: str,
    model_id: str = DEFAULT_UPSCALE_MODEL,
    target_width: int = 2048,
    target_height: int = 2048,
) -> tuple[bytes, int, int, str, dict[str, Any]]:
    """Run fal.ai AI upscaling capped at 4x while preserving input aspect ratio and RGBA alpha."""
    model_spec = UPSCALE_MODELS.get(model_id)
    if not model_spec:
        raise ValueError(
            f"Unsupported upscale model '{model_id}'. Allowed: {', '.join(UPSCALE_MODELS.keys())}"
        )

    source_img = Image.open(io.BytesIO(source_bytes))
    in_w, in_h = source_img.size
    if target_width <= in_w and target_height <= in_h:
        raise ValueError("No upscale needed: target resolution is not larger than input resolution.")

    has_alpha = source_img.mode in ("RGBA", "LA") or "transparency" in source_img.info
    alpha_band = source_img.convert("RGBA").getchannel("A") if has_alpha else None

    requested_scale = max(target_width / max(in_w, 1), target_height / max(in_h, 1))
    effective_scale = min(MAX_UPSCALE_FACTOR, requested_scale)
    final_w = min(target_width, max(in_w + 1, int(round(in_w * MAX_UPSCALE_FACTOR))))
    final_h = min(target_height, max(in_h + 1, int(round(in_h * MAX_UPSCALE_FACTOR))))

    arguments = _build_upscale_arguments(model_id, resolved_source_image, effective_scale)
    client = AsyncClient(key=api_key)
    raw: dict[str, Any] = await client.subscribe(model_id, arguments=arguments)
    remote_url = _extract_remote_url(raw, model_id)

    upscaled_raw = await session_storage.load_image_bytes(remote_url)
    upscaled_img = Image.open(io.BytesIO(upscaled_raw)).convert("RGBA")

    if upscaled_img.size != (final_w, final_h):
        upscaled_img = upscaled_img.resize((final_w, final_h), Image.Resampling.LANCZOS)

    if alpha_band is not None:
        upscaled_alpha = alpha_band.resize((final_w, final_h), Image.Resampling.LANCZOS)
        upscaled_img.putalpha(upscaled_alpha)

    out_buf = io.BytesIO()
    upscaled_img.save(out_buf, format="PNG")
    return out_buf.getvalue(), final_w, final_h, remote_url, arguments
