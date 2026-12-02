from typing import Any, Optional
from app.adapters.base import BaseImageModelAdapter, PRESET_IMAGE_SIZE_MAP
from app.schemas.generation import UnifiedGenerationRequest
from app.schemas.models import AdvancedParameterSpec, AspectRatio, ModelDescriptor


class Flux2ProEditAdapter(BaseImageModelAdapter):
    descriptor = ModelDescriptor(
        id="flux-2-pro-edit",
        name="FLUX.2 [pro] Edit",
        provider="Black Forest Labs",
        fal_endpoint="fal-ai/flux-2-pro/edit",
        tagline="High-Fidelity Instructional Edit",
        description="Instructional image editing and restyling with native 4:5 support and strong subject consistency.",
        cost_tier="studio",
        estimated_cost_eur=0.04,
        cost_label="~0.04 EUR / img",
        supported_operations=["edit", "variation"],
        requires_source_image=True,
        supported_aspect_ratios=["1:1", "4:5", "16:9", "9:16", "4:3", "3:4"],
        marketing_badges=["Scene Editing", "4:5 Native"],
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
