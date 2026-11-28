from typing import Any, Optional
from app.adapters.base import BaseImageModelAdapter, STRICT_ENUM_IMAGE_SIZE_MAP
from app.schemas.generation import UnifiedGenerationRequest
from app.schemas.models import (
    AdvancedParameterSpec,
    AspectRatio,
    ModelDescriptor,
    ParameterOption,
)


VALID_RECRAFT_STYLES = {
    "realistic_image",
    "digital_illustration",
    "vector_illustration",
}


class RecraftV3Adapter(BaseImageModelAdapter):
    descriptor = ModelDescriptor(
        id="recraft-v3",
        name="Recraft V3",
        provider="Recraft",
        fal_endpoint="fal-ai/recraft/v3/text-to-image",
        tagline="Brand Design & Typography",
        description="Purpose-built for graphic design, accurate poster headlines, and brand illustrations.",
        cost_tier="studio",
        estimated_cost_eur=0.04,
        cost_label="~0.04 EUR / img",
        supported_operations=["generate"],
        requires_source_image=False,
        supported_aspect_ratios=["1:1", "4:5", "16:9", "9:16", "4:3", "3:4"],
        aspect_ratio_fallbacks={"4:5": "3:4"},
        marketing_badges=["Typography", "Brand & Vector"],
        advanced_parameters=[
            AdvancedParameterSpec(
                key="style_preset",
                label="Visual Style",
                param_type="select",
                default="realistic_image",
                options=[
                    ParameterOption(value="realistic_image", label="Realistic Photography"),
                    ParameterOption(value="digital_illustration", label="Brand Illustration"),
                    ParameterOption(value="vector_illustration", label="Clean Vector Graphic"),
                ],
                description="Select Recraft V3's native art direction mode.",
            ),
        ],
    )

    def build_fal_arguments(
        self,
        req: UnifiedGenerationRequest,
        effective_ratio: AspectRatio,
        resolved_source_image: Optional[str],
    ) -> dict[str, Any]:
        style = req.parameters.style_preset or "realistic_image"
        if style not in VALID_RECRAFT_STYLES:
            style = "realistic_image"
        return {
            "prompt": req.prompt.strip(),
            "image_size": STRICT_ENUM_IMAGE_SIZE_MAP[effective_ratio],
            "style": style,
            "enable_safety_checker": True,
        }
