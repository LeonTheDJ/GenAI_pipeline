from typing import Any, Optional
from app.adapters.base import BaseImageModelAdapter
from app.adapters.fast_lightning_sdxl import snap_lightning_steps
from app.schemas.generation import UnifiedGenerationRequest
from app.schemas.models import AdvancedParameterSpec, AspectRatio, ModelDescriptor


class FastLightningImg2ImgAdapter(BaseImageModelAdapter):
    descriptor = ModelDescriptor(
        id="fast-lightning-img2img",
        name="SDXL Lightning Img2Img",
        provider="Stability / ByteDance",
        fal_endpoint="fal-ai/fast-lightning-sdxl/image-to-image",
        tagline="Ultra-Cheap Iterative Variation",
        description="Low-cost image-to-image variation endpoint for testing iterative branching and strength sliders.",
        cost_tier="budget",
        estimated_cost_eur=0.0015,
        cost_label="~0.0015 EUR / img",
        supported_operations=["variation", "edit"],
        requires_source_image=True,
        supported_aspect_ratios=["1:1", "4:5", "16:9", "9:16", "4:3", "3:4"],
        marketing_badges=["Budget Test", "Img2Img"],
        advanced_parameters=[
            AdvancedParameterSpec(
                key="strength",
                label="Transformation Strength",
                param_type="slider",
                min_val=0.10,
                max_val=0.95,
                step=0.05,
                default=0.75,
                description="Lower keeps original structure; higher gives the prompt more freedom.",
            ),
            AdvancedParameterSpec(
                key="num_inference_steps",
                label="Lightning Steps (1/2/4/8)",
                param_type="slider",
                min_val=1,
                max_val=8,
                step=1,
                default=4,
                description="Distilled denoising steps.",
            ),
            AdvancedParameterSpec(
                key="seed",
                label="Seed",
                param_type="number",
                description="Optional seed for repeatable variations.",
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
        strength = req.parameters.strength if req.parameters.strength is not None else 0.75
        strength = max(0.10, min(0.95, strength))
        payload: dict[str, Any] = {
            "prompt": req.prompt.strip(),
            "image_url": resolved_source_image,
            "strength": round(strength, 2),
            "num_inference_steps": str(snap_lightning_steps(req.parameters.num_inference_steps)),
            "num_images": 1,
            "enable_safety_checker": True,
        }
        if req.parameters.seed is not None:
            payload["seed"] = req.parameters.seed
        return payload
