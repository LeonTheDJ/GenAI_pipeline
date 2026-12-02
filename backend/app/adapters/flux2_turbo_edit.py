from typing import Any, Optional
from app.adapters.base import BaseImageModelAdapter, PRESET_IMAGE_SIZE_MAP
from app.schemas.generation import UnifiedGenerationRequest
from app.schemas.models import AdvancedParameterSpec, AspectRatio, ModelDescriptor


class Flux2TurboEditAdapter(BaseImageModelAdapter):
    descriptor = ModelDescriptor(
        id="flux-2-turbo-edit",
        name="FLUX.2 [turbo] Edit",
        provider="Black Forest Labs",
        fal_endpoint="fal-ai/flux-2/turbo/edit",
        tagline="Fast Low-Cost Instructional Edit",
        description="Distilled FLUX.2 instructional image editing with native 4:5 support at low cost.",
        cost_tier="budget",
        estimated_cost_eur=0.015,
        cost_label="~0.015 EUR / img",
        supported_operations=["edit", "variation"],
        requires_source_image=True,
        supported_aspect_ratios=["1:1", "4:5", "16:9", "9:16", "4:3", "3:4"],
        marketing_badges=["Budget Test", "4:5 Native"],
        advanced_parameters=[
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
            "image_urls": [resolved_source_image],
            "image_size": PRESET_IMAGE_SIZE_MAP[effective_ratio],
            "enable_safety_checker": True,
        }
        if req.parameters.seed is not None:
            payload["seed"] = req.parameters.seed
        return payload
