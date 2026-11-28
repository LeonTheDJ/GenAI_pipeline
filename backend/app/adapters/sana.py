from typing import Any, Optional
from app.adapters.base import BaseImageModelAdapter, PRESET_IMAGE_SIZE_MAP
from app.schemas.generation import UnifiedGenerationRequest
from app.schemas.models import AdvancedParameterSpec, AspectRatio, ModelDescriptor


class SanaAdapter(BaseImageModelAdapter):
    descriptor = ModelDescriptor(
        id="sana",
        name="NVIDIA Sana",
        provider="NVIDIA",
        fal_endpoint="fal-ai/sana",
        tagline="Ultra-Cheap Drafts & Testing",
        description="Linear diffusion transformer for rapid concept testing at minimal cost.",
        cost_tier="budget",
        estimated_cost_eur=0.001,
        cost_label="~0.001 EUR / MP",
        supported_operations=["generate"],
        requires_source_image=False,
        supported_aspect_ratios=["1:1", "4:5", "16:9", "9:16", "4:3", "3:4"],
        marketing_badges=["Budget Test", "Ultra-Low Cost"],
        advanced_parameters=[
            AdvancedParameterSpec(
                key="num_inference_steps",
                label="Inference Steps",
                param_type="slider",
                min_val=8,
                max_val=36,
                step=2,
                default=18,
                description="Denoising steps (18 balances speed and sharpness).",
            ),
            AdvancedParameterSpec(
                key="guidance_scale",
                label="Guidance Scale",
                param_type="slider",
                min_val=1.0,
                max_val=12.0,
                step=0.5,
                default=5.0,
                description="How strictly the output follows the text prompt.",
            ),
            AdvancedParameterSpec(
                key="negative_prompt",
                label="Negative Prompt",
                param_type="text",
                default="",
                description="Visual elements to exclude from the output.",
            ),
            AdvancedParameterSpec(
                key="seed",
                label="Seed",
                param_type="number",
                description="Optional fixed seed for reproducible renders.",
            ),
        ],
    )

    def build_fal_arguments(
        self,
        req: UnifiedGenerationRequest,
        effective_ratio: AspectRatio,
        resolved_source_image: Optional[str],
    ) -> dict[str, Any]:
        steps = req.parameters.num_inference_steps or 18
        steps = max(4, min(40, steps))
        payload: dict[str, Any] = {
            "prompt": req.prompt.strip(),
            "image_size": PRESET_IMAGE_SIZE_MAP[effective_ratio],
            "num_inference_steps": steps,
            "num_images": 1,
            "enable_safety_checker": True,
        }
        if req.parameters.guidance_scale is not None:
            payload["guidance_scale"] = req.parameters.guidance_scale
        if req.parameters.negative_prompt:
            payload["negative_prompt"] = req.parameters.negative_prompt.strip()
        if req.parameters.seed is not None:
            payload["seed"] = req.parameters.seed
        return payload
