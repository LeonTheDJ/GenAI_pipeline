import io
from typing import Any
from fal_client import AsyncClient
from PIL import Image
from app.services.storage import session_storage

REMOVE_BG_MODELS: dict[str, dict[str, Any]] = {
    "fal-ai/birefnet": {
        "name": "BiRefNet (Fast)",
        "cost_eur": 0.001,
        "extra_args": {"output_format": "png", "refine_foreground": True},
    },
    "fal-ai/birefnet/v2": {
        "name": "BiRefNet v2 (Fine Edges)",
        "cost_eur": 0.002,
        "extra_args": {"output_format": "png", "refine_foreground": True},
    },
    "fal-ai/bria/background/remove": {
        "name": "Bria Commercial Cutout",
        "cost_eur": 0.018,
        "extra_args": {},
    },
}

DEFAULT_REMOVE_BG_MODEL = "fal-ai/birefnet"


async def remove_background_fal(
    resolved_source_image: str,
    api_key: str,
    model_id: str = DEFAULT_REMOVE_BG_MODEL,
) -> tuple[bytes, bytes, int, int, str, dict[str, Any]]:
    """Run fal.ai background removal with the selected model and extract RGBA cutout + alpha mask."""
    model_spec = REMOVE_BG_MODELS.get(model_id)
    if not model_spec:
        raise ValueError(
            f"Unsupported background removal model '{model_id}'. Allowed: {', '.join(REMOVE_BG_MODELS.keys())}"
        )

    arguments: dict[str, Any] = {
        "image_url": resolved_source_image,
        **model_spec["extra_args"],
    }
    client = AsyncClient(key=api_key)
    raw: dict[str, Any] = await client.subscribe(model_id, arguments=arguments)

    image_obj = raw.get("image")
    remote_url: str | None = None
    if isinstance(image_obj, dict):
        remote_url = image_obj.get("url")
    elif isinstance(raw.get("images"), list) and raw["images"]:
        first = raw["images"][0]
        if isinstance(first, dict):
            remote_url = first.get("url")

    if not remote_url:
        raise RuntimeError(f"Unexpected {model_id} response: {raw}")

    cutout_raw = await session_storage.load_image_bytes(remote_url)
    cutout_img = Image.open(io.BytesIO(cutout_raw)).convert("RGBA")
    width, height = cutout_img.size

    cutout_buf = io.BytesIO()
    cutout_img.save(cutout_buf, format="PNG")

    alpha_band = cutout_img.getchannel("A")
    mask_img = Image.merge("RGB", (alpha_band, alpha_band, alpha_band))
    mask_buf = io.BytesIO()
    mask_img.save(mask_buf, format="PNG")

    return cutout_buf.getvalue(), mask_buf.getvalue(), width, height, remote_url, model_spec
