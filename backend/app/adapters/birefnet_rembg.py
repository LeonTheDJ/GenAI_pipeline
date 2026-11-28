import io
from typing import Any
from fal_client import AsyncClient
from PIL import Image
from app.services.storage import session_storage

BIREFNET_ENDPOINT = "fal-ai/birefnet"
BIREFNET_ESTIMATED_COST_EUR = 0.001


async def remove_background_fal(
    resolved_source_image: str,
    api_key: str,
) -> tuple[bytes, bytes, int, int, str]:
    """Run fal-ai/birefnet background removal and extract RGBA cutout + alpha mask."""
    client = AsyncClient(key=api_key)
    raw: dict[str, Any] = await client.subscribe(
        BIREFNET_ENDPOINT,
        arguments={
            "image_url": resolved_source_image,
            "output_format": "png",
            "refine_foreground": True,
        },
    )

    image_obj = raw.get("image")
    remote_url: str | None = None
    if isinstance(image_obj, dict):
        remote_url = image_obj.get("url")
    elif isinstance(raw.get("images"), list) and raw["images"]:
        first = raw["images"][0]
        if isinstance(first, dict):
            remote_url = first.get("url")

    if not remote_url:
        raise RuntimeError(f"Unexpected fal-ai/birefnet response: {raw}")

    cutout_raw = await session_storage.load_image_bytes(remote_url)
    cutout_img = Image.open(io.BytesIO(cutout_raw)).convert("RGBA")
    width, height = cutout_img.size

    cutout_buf = io.BytesIO()
    cutout_img.save(cutout_buf, format="PNG")

    alpha_band = cutout_img.getchannel("A")
    mask_img = Image.merge("RGB", (alpha_band, alpha_band, alpha_band))
    mask_buf = io.BytesIO()
    mask_img.save(mask_buf, format="PNG")

    return cutout_buf.getvalue(), mask_buf.getvalue(), width, height, remote_url
