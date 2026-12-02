from typing import Any, Optional
from app.adapters.base import BaseImageModelAdapter
from app.schemas.generation import UnifiedGenerationRequest
from app.schemas.models import AdvancedParameterSpec, AspectRatio, ModelDescriptor


class NanoBananaProAdapter(BaseImageModelAdapter):
    descriptor = ModelDescriptor(
        id="nano-banana-pro",
        name="Nano Banana Pro",
        provider="Google",
        fal_endpoint="fal-ai/nano-banana-pro",
        tagline="Flagship Multimodal Generation",
        description="Google Gemini 3 Pro Image generation with native 4:5 support, rich scene detail, and accurate typography.",
        cost_tier="studio",
        estimated_cost_eur=0.14,
        cost_label="~0.14 EUR / img",
        supported_operations=["generate"],
        requires_source_image=False,
        supported_aspect_ratios=["1:1", "4:5", "16:9", "9:16", "4:3", "3:4"],
        marketing_badges=["Flagship", "4:5 Native"],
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
        }
        if req.parameters.seed is not None:
            payload["seed"] = req.parameters.seed
        return payload
