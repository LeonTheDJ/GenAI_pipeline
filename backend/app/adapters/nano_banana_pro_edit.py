from typing import Any, Optional
from app.adapters.base import BaseImageModelAdapter
from app.schemas.generation import UnifiedGenerationRequest
from app.schemas.models import AdvancedParameterSpec, AspectRatio, ModelDescriptor


class NanoBananaProEditAdapter(BaseImageModelAdapter):
    descriptor = ModelDescriptor(
        id="nano-banana-pro-edit",
        name="Nano Banana Pro Edit",
        provider="Google",
        fal_endpoint="fal-ai/nano-banana-pro/edit",
        tagline="Flagship Multimodal Image Edit",
        description="Google Gemini 3 Pro Image editing for complex scene, typography, and identity-preserving edits.",
        cost_tier="studio",
        estimated_cost_eur=0.14,
        cost_label="~0.14 EUR / img",
        supported_operations=["edit", "variation"],
        requires_source_image=True,
        supported_aspect_ratios=["1:1", "4:5", "16:9", "9:16", "4:3", "3:4"],
        marketing_badges=["Flagship Edit", "4:5 Native"],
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
            "aspect_ratio": effective_ratio,
            "num_images": 1,
        }
        if req.parameters.seed is not None:
            payload["seed"] = req.parameters.seed
        return payload
