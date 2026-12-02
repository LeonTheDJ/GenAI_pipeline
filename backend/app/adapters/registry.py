from app.adapters.base import BaseImageModelAdapter
from app.adapters.fast_lightning_sdxl import FastLightningSdxlAdapter
from app.adapters.flux2_pro_edit import Flux2ProEditAdapter
from app.adapters.flux2_turbo_edit import Flux2TurboEditAdapter
from app.adapters.flux_schnell import FluxSchnellAdapter
from app.adapters.imagen4 import Imagen4Adapter
from app.adapters.nano_banana_pro import NanoBananaProAdapter
from app.adapters.nano_banana_pro_edit import NanoBananaProEditAdapter
from app.adapters.recraft_v3 import RecraftV3Adapter
from app.adapters.sana import SanaAdapter
from app.schemas.models import ModelDescriptor


FORBIDDEN_MEDIA_KEYWORDS = (
    "video",
    "kling",
    "veo",
    "sora",
    "runway",
    "minimax",
    "luma",
    "hunyuan-video",
    "wan-",
    "trellis",
)


class ModelRegistry:
    """Strict image-only model registry preventing costly video or unknown endpoint calls."""

    def __init__(self) -> None:
        adapters: list[BaseImageModelAdapter] = [
            SanaAdapter(),
            FastLightningSdxlAdapter(),
            FluxSchnellAdapter(),
            Flux2TurboEditAdapter(),
            Flux2ProEditAdapter(),
            NanoBananaProEditAdapter(),
            RecraftV3Adapter(),
            Imagen4Adapter(),
            NanoBananaProAdapter(),
        ]
        self._adapters: dict[str, BaseImageModelAdapter] = {}
        for adapter in adapters:
            endpoint_lower = adapter.descriptor.fal_endpoint.lower()
            if any(token in endpoint_lower for token in FORBIDDEN_MEDIA_KEYWORDS):
                raise RuntimeError(
                    f"Blocked non-image endpoint registration: {adapter.descriptor.fal_endpoint}"
                )
            self._adapters[adapter.descriptor.id] = adapter

    def list_descriptors(self) -> list[ModelDescriptor]:
        return [adapter.descriptor for adapter in self._adapters.values()]

    def get_adapter(self, model_id: str) -> BaseImageModelAdapter:
        cleaned = model_id.strip().lower()
        if any(token in cleaned for token in FORBIDDEN_MEDIA_KEYWORDS):
            raise PermissionError(
                f"Model '{model_id}' is blocked by the image-only budget guardrail."
            )
        adapter = self._adapters.get(cleaned)
        if not adapter:
            available = ", ".join(self._adapters.keys())
            raise KeyError(
                f"Unknown or unapproved model_id '{model_id}'. Allowed models: {available}"
            )
        return adapter


model_registry = ModelRegistry()
