import asyncio
import io
from typing import Optional
from PIL import Image

_REMBG_SESSION = None


def _run_rembg_sync(image_bytes: bytes) -> tuple[bytes, bytes, int, int]:
    """Run local rembg segmentation and extract both RGBA cutout and grayscale alpha mask."""
    global _REMBG_SESSION
    from rembg import new_session, remove

    if _REMBG_SESSION is None:
        _REMBG_SESSION = new_session("u2net")

    input_img = Image.open(io.BytesIO(image_bytes)).convert("RGBA")
    cutout_img = remove(input_img, session=_REMBG_SESSION)
    if not isinstance(cutout_img, Image.Image):
        cutout_img = Image.open(io.BytesIO(cutout_img)).convert("RGBA")

    width, height = cutout_img.size

    # Save RGBA cutout PNG
    cutout_buf = io.BytesIO()
    cutout_img.save(cutout_buf, format="PNG")

    # Extract alpha channel as RGB grayscale mask PNG (white=subject, black=background)
    alpha_band = cutout_img.getchannel("A")
    mask_img = Image.merge("RGB", (alpha_band, alpha_band, alpha_band))
    mask_buf = io.BytesIO()
    mask_img.save(mask_buf, format="PNG")

    return cutout_buf.getvalue(), mask_buf.getvalue(), width, height


async def remove_background_local(image_bytes: bytes) -> tuple[bytes, bytes, int, int]:
    """Asynchronously run local background removal in a worker thread (0.00 EUR API spend)."""
    return await asyncio.to_thread(_run_rembg_sync, image_bytes)
