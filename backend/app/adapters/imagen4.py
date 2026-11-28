from typing import Any, Optional
from app.adapters.base import BaseImageModelAdapter
from app.schemas.generation import UnifiedGenerationRequest
from app.schemas.models import AdvancedParameterSpec, AspectRatio, ModelDescriptor


class Imagen4Adapter(BaseImageModelAdapter):
    descriptor = ModelDescriptor(
        id="imagen-4",
        name="Google Imagen 4",
        provider="Google",
        fal_endpoint="fal-ai/imagen4/preview",
        tagline="Studio Quality & Lighting",
        description="Flagship studio photography model excelling at natural lighting, textures, and realism.",
        cost_tier="studio",
        estimated_cost_eur=0.04,
        cost_label="~0.04 EUR / img",
        supported_operations=["generate"],
        requires_source_image=False,
        supported_aspect_ratios=["1:1", "4:5", "16:9", "9:16", "4:3", "3:4"],
        aspect_ratio_fallbacks={"4:5": "3:4"},
        marketing_badges=["Studio Quality", "Natural Light"],
        advanced_parameters=[
            AdvancedParameterSpec(
                key="seed",
                label="Seed",
                param_type="number",
                description="Optional seed for reproducible studio renders.",
            ),
        ],
    )

    def build_fal_arguments(
        self,
        req: UnifiedGenerationRequest,
        effective_ratio: AspectRatio,
        resolved_source_image: Optional[str],
    ) -> dict[str, Any]:
        payload: dict[str, Any] = {
            "prompt": req.prompt.strip(),
            "aspect_ratio": effective_ratio,
            "num_images": 1,
            "resolution": "1K",
        }
        if req.parameters.seed is not None:
            payload["seed"] = req.parameters.seed
        return payload
