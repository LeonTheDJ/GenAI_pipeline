from typing import Any, Optional
from app.adapters.base import BaseImageModelAdapter
from app.schemas.generation import UnifiedGenerationRequest
from app.schemas.models import AdvancedParameterSpec, AspectRatio, ModelDescriptor


KONTEXT_ASPECT_MAP: dict[AspectRatio, str] = {
    "1:1": "1:1",
    "4:5": "3:4",
    "16:9": "16:9",
    "9:16": "9:16",
    "4:3": "4:3",
    "3:4": "3:4",
}


class FluxKontextAdapter(BaseImageModelAdapter):
    descriptor = ModelDescriptor(
        id="flux-kontext",
        name="FLUX.1 Kontext [Pro]",
        provider="Black Forest Labs",
        fal_endpoint="fal-ai/flux-pro/kontext",
        tagline="Smart Instructional Image Edit",
        description="Edit lighting, backgrounds, or props via natural-language instructions while preserving subject identity.",
        cost_tier="studio",
        estimated_cost_eur=0.04,
        cost_label="~0.04 EUR / img",
        supported_operations=["edit", "variation"],
        requires_source_image=True,
        supported_aspect_ratios=["1:1", "4:5", "16:9", "9:16", "4:3", "3:4"],
        aspect_ratio_fallbacks={"4:5": "3:4"},
        marketing_badges=["Scene Editing", "Subject Consistency"],
        advanced_parameters=[
            AdvancedParameterSpec(
                key="guidance_scale",
                label="Edit Guidance Scale",
                param_type="slider",
                min_val=1.0,
                max_val=10.0,
                step=0.5,
                default=3.5,
                description="Controls how strongly the edit instruction modifies the scene.",
            ),
            AdvancedParameterSpec(
                key="seed",
                label="Seed",
                param_type="number",
                description="Optional seed for repeatable edits.",
            ),
        ],
    )

    def build_fal_arguments(
        self,
        req: UnifiedGenerationRequest,
        effective_ratio: AspectRatio,
        resolved_source_image: Optional[str],
    ) -> dict[str, Any]:
        assert resolved_source_image is not None
        payload: dict[str, Any] = {
            "prompt": req.prompt.strip(),
            "image_url": resolved_source_image,
            "aspect_ratio": KONTEXT_ASPECT_MAP[effective_ratio],
        }
        if req.parameters.guidance_scale is not None:
            payload["guidance_scale"] = req.parameters.guidance_scale
        if req.parameters.seed is not None:
            payload["seed"] = req.parameters.seed
        return payload
