from typing import Any, Optional
from app.adapters.base import BaseImageModelAdapter
from app.schemas.generation import UnifiedGenerationRequest
from app.schemas.models import AdvancedParameterSpec, AspectRatio, ModelDescriptor


class FluxDevImg2ImgAdapter(BaseImageModelAdapter):
    descriptor = ModelDescriptor(
        id="flux-dev-img2img",
        name="FLUX.1 Dev Img2Img",
        provider="Black Forest Labs",
        fal_endpoint="fal-ai/flux/dev/image-to-image",
        tagline="High-Fidelity Strength Variation",
        description="Restyle or evolve an existing image with fine control over composition retention.",
        cost_tier="studio",
        estimated_cost_eur=0.03,
        cost_label="~0.03 EUR / MP",
        supported_operations=["variation", "edit"],
        requires_source_image=True,
        supported_aspect_ratios=["1:1", "4:5", "16:9", "9:16", "4:3", "3:4"],
        marketing_badges=["Style Variation", "Strength Control"],
        advanced_parameters=[
            AdvancedParameterSpec(
                key="strength",
                label="Transformation Strength",
                param_type="slider",
                min_val=0.10,
                max_val=0.95,
                step=0.05,
                default=0.75,
                description="0.30 keeps close composition; 0.85 reimagines heavily.",
            ),
            AdvancedParameterSpec(
                key="guidance_scale",
                label="Guidance Scale",
                param_type="slider",
                min_val=1.0,
                max_val=10.0,
                step=0.5,
                default=3.5,
                description="Prompt adherence weight.",
            ),
            AdvancedParameterSpec(
                key="num_inference_steps",
                label="Inference Steps",
                param_type="slider",
                min_val=12,
                max_val=50,
                step=2,
                default=28,
                description="Denoising steps (28 recommended).",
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
        steps = req.parameters.num_inference_steps or 28
        steps = max(10, min(50, steps))
        payload: dict[str, Any] = {
            "prompt": req.prompt.strip(),
            "image_url": resolved_source_image,
            "strength": round(strength, 2),
            "num_inference_steps": steps,
            "guidance_scale": req.parameters.guidance_scale or 3.5,
            "num_images": 1,
            "enable_safety_checker": True,
        }
        if req.parameters.seed is not None:
            payload["seed"] = req.parameters.seed
        return payload
