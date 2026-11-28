from typing import Any, Optional
from app.adapters.base import BaseImageModelAdapter, PRESET_IMAGE_SIZE_MAP
from app.schemas.generation import UnifiedGenerationRequest
from app.schemas.models import AdvancedParameterSpec, AspectRatio, ModelDescriptor


VALID_LIGHTNING_STEPS = (1, 2, 4, 8)


def snap_lightning_steps(raw_steps: Optional[int]) -> int:
    if raw_steps is None:
        return 4
    return min(VALID_LIGHTNING_STEPS, key=lambda valid: abs(valid - raw_steps))


class FastLightningSdxlAdapter(BaseImageModelAdapter):
    descriptor = ModelDescriptor(
        id="fast-lightning-sdxl",
        name="SDXL Lightning (4-Step)",
        provider="Stability / ByteDance",
        fal_endpoint="fal-ai/fast-lightning-sdxl",
        tagline="Sub-Second Concept Sketches",
        description="Distilled 4-step SDXL pipeline ideal for instant layout and prompt testing.",
        cost_tier="budget",
        estimated_cost_eur=0.0015,
        cost_label="~0.0015 EUR / img",
        supported_operations=["generate"],
        requires_source_image=False,
        supported_aspect_ratios=["1:1", "4:5", "16:9", "9:16", "4:3", "3:4"],
        marketing_badges=["Budget Test", "Sub-Second"],
        advanced_parameters=[
            AdvancedParameterSpec(
                key="num_inference_steps",
                label="Lightning Steps (1/2/4/8)",
                param_type="slider",
                min_val=1,
                max_val=8,
                step=1,
                default=4,
                description="Automatically snapped to valid distilled step counts (1, 2, 4, or 8).",
            ),
            AdvancedParameterSpec(
                key="seed",
                label="Seed",
                param_type="number",
                description="Optional seed for repeatable layouts.",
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
            "image_size": PRESET_IMAGE_SIZE_MAP[effective_ratio],
            "num_inference_steps": str(snap_lightning_steps(req.parameters.num_inference_steps)),
            "num_images": 1,
            "enable_safety_checker": True,
        }
        if req.parameters.seed is not None:
            payload["seed"] = req.parameters.seed
        return payload
