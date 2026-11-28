from typing import Any, Optional
from app.adapters.base import BaseImageModelAdapter, PRESET_IMAGE_SIZE_MAP
from app.schemas.generation import UnifiedGenerationRequest
from app.schemas.models import AdvancedParameterSpec, AspectRatio, ModelDescriptor


class FluxSchnellAdapter(BaseImageModelAdapter):
    descriptor = ModelDescriptor(
        id="flux-schnell",
        name="FLUX.1 Schnell",
        provider="Black Forest Labs",
        fal_endpoint="fal-ai/flux/schnell",
        tagline="Fast Photorealism",
        description="High-speed photorealistic ideation model with strong prompt adherence.",
        cost_tier="budget",
        estimated_cost_eur=0.003,
        cost_label="~0.003 EUR / MP",
        supported_operations=["generate"],
        requires_source_image=False,
        supported_aspect_ratios=["1:1", "4:5", "16:9", "9:16", "4:3", "3:4"],
        marketing_badges=["Fast Photorealism", "Low Cost"],
        advanced_parameters=[
            AdvancedParameterSpec(
                key="num_inference_steps",
                label="Inference Steps",
                param_type="slider",
                min_val=1,
                max_val=12,
                step=1,
                default=4,
                description="4 steps is optimal for FLUX.1 Schnell.",
            ),
            AdvancedParameterSpec(
                key="seed",
                label="Seed",
                param_type="number",
                description="Lock seed to iterate reproducibly.",
            ),
        ],
    )

    def build_fal_arguments(
        self,
        req: UnifiedGenerationRequest,
        effective_ratio: AspectRatio,
        resolved_source_image: Optional[str],
    ) -> dict[str, Any]:
        steps = req.parameters.num_inference_steps or 4
        steps = max(1, min(12, steps))
        payload: dict[str, Any] = {
            "prompt": req.prompt.strip(),
            "image_size": PRESET_IMAGE_SIZE_MAP[effective_ratio],
            "num_inference_steps": steps,
            "num_images": 1,
            "enable_safety_checker": True,
        }
        if req.parameters.seed is not None:
            payload["seed"] = req.parameters.seed
        return payload
