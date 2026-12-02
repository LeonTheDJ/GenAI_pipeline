from abc import ABC, abstractmethod
from typing import Any, Optional
from fal_client import AsyncClient
from pydantic import BaseModel
from app.schemas.generation import UnifiedGenerationRequest
from app.schemas.models import AspectRatio, ModelDescriptor


PRESET_IMAGE_SIZE_MAP: dict[AspectRatio, Any] = {
    "1:1": "square_hd",
    "4:5": {"width": 1024, "height": 1280},
    "16:9": "landscape_16_9",
    "9:16": "portrait_16_9",
    "4:3": "landscape_4_3",
    "3:4": "portrait_4_3",
}

STRICT_ENUM_IMAGE_SIZE_MAP: dict[AspectRatio, str] = {
    "1:1": "square_hd",
    "4:5": "portrait_4_3",
    "16:9": "landscape_16_9",
    "9:16": "portrait_16_9",
    "4:3": "landscape_4_3",
    "3:4": "portrait_4_3",
}


class GenerationOutput(BaseModel):
    remote_image_url: str
    width: Optional[int] = None
    height: Optional[int] = None
    seed: Optional[int] = None
    normalized_arguments: dict[str, Any]
    effective_aspect_ratio: AspectRatio
    aspect_ratio_note: Optional[str] = None


def extract_fal_image_entry(raw: dict[str, Any], endpoint: str) -> dict[str, Any]:
    """Extract the primary image dict ({url, width?, height?}) from heterogeneous fal.ai responses."""
    image_entry: Optional[dict[str, Any]] = None
    images = raw.get("images")
    image_obj = raw.get("image")

    if isinstance(images, list) and images:
        first = images[0]
        if isinstance(first, dict):
            image_entry = first
        elif isinstance(first, str):
            image_entry = {"url": first}
    elif isinstance(image_obj, dict):
        image_entry = image_obj
    elif isinstance(image_obj, str):
        image_entry = {"url": image_obj}

    if not image_entry or not image_entry.get("url"):
        raise ValueError(f"Unexpected response structure from {endpoint}: missing image URL.")
    return image_entry


def extract_fal_image_url(raw: dict[str, Any], endpoint: str) -> str:
    """Extract the primary remote image URL string from a fal.ai response."""
    return str(extract_fal_image_entry(raw, endpoint)["url"])


class BaseImageModelAdapter(ABC):
    descriptor: ModelDescriptor

    def resolve_aspect_ratio(
        self, requested: AspectRatio
    ) -> tuple[AspectRatio, Optional[str]]:
        if requested in self.descriptor.aspect_ratio_fallbacks:
            mapped = self.descriptor.aspect_ratio_fallbacks[requested]
            note = (
                f"Mapped {requested} to closest supported ratio {mapped} "
                f"for {self.descriptor.name}."
            )
            return mapped, note
        return requested, None

    def validate_request(
        self,
        req: UnifiedGenerationRequest,
        resolved_source_image: Optional[str],
    ) -> None:
        if self.descriptor.requires_source_image and not resolved_source_image:
            raise ValueError(
                f"{self.descriptor.name} requires a parent or uploaded reference image."
            )
        if not self.descriptor.requires_source_image and resolved_source_image:
            raise ValueError(
                f"{self.descriptor.name} is text-to-image only and does not support a wired image input. "
                "Select an Img2Img model (FLUX.2 [turbo] Edit, FLUX.2 [pro] Edit, or Nano Banana Pro Edit) "
                "or disconnect the image wire."
            )

    @abstractmethod
    def build_fal_arguments(
        self,
        req: UnifiedGenerationRequest,
        effective_ratio: AspectRatio,
        resolved_source_image: Optional[str],
    ) -> dict[str, Any]:
        """Translate unified parameters into provider-specific fal.ai arguments."""

    def parse_fal_response(
        self,
        raw: dict[str, Any],
        payload: dict[str, Any],
        effective_ratio: AspectRatio,
        ratio_note: Optional[str],
    ) -> GenerationOutput:
        image_entry = extract_fal_image_entry(raw, self.descriptor.fal_endpoint)

        seed_val = raw.get("seed")
        if seed_val is not None:
            try:
                seed_val = int(seed_val)
            except (TypeError, ValueError):
                seed_val = None

        return GenerationOutput(
            remote_image_url=str(image_entry["url"]),
            width=image_entry.get("width"),
            height=image_entry.get("height"),
            seed=seed_val,
            normalized_arguments=payload,
            effective_aspect_ratio=effective_ratio,
            aspect_ratio_note=ratio_note,
        )

    async def execute(
        self,
        req: UnifiedGenerationRequest,
        api_key: str,
        resolved_source_image: Optional[str] = None,
    ) -> GenerationOutput:
        self.validate_request(req, resolved_source_image)
        effective_ratio, ratio_note = self.resolve_aspect_ratio(req.aspect_ratio)
        payload = self.build_fal_arguments(req, effective_ratio, resolved_source_image)

        client = AsyncClient(key=api_key, default_timeout=120.0)
        raw = await client.subscribe(
            self.descriptor.fal_endpoint,
            arguments=payload,
            client_timeout=120.0,
        )
        if not isinstance(raw, dict):
            raise ValueError(f"Expected dict response from {self.descriptor.fal_endpoint}.")
        return self.parse_fal_response(raw, payload, effective_ratio, ratio_note)
