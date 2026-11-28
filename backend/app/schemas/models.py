from typing import Any, Literal, Optional
from pydantic import BaseModel, Field


CostTier = Literal["budget", "studio"]
OperationMode = Literal["generate", "edit", "variation"]
AspectRatio = Literal["1:1", "4:5", "16:9", "9:16", "4:3", "3:4"]


class ParameterOption(BaseModel):
    value: str
    label: str


class AdvancedParameterSpec(BaseModel):
    key: Literal[
        "seed",
        "guidance_scale",
        "strength",
        "num_inference_steps",
        "style_preset",
        "negative_prompt",
    ]
    label: str
    param_type: Literal["number", "slider", "select", "text"]
    min_val: Optional[float] = None
    max_val: Optional[float] = None
    step: Optional[float] = None
    default: Optional[Any] = None
    options: list[ParameterOption] = Field(default_factory=list)
    description: str = ""


class ModelDescriptor(BaseModel):
    id: str
    name: str
    provider: str
    fal_endpoint: str
    tagline: str
    description: str
    cost_tier: CostTier
    estimated_cost_eur: float
    cost_label: str
    supported_operations: list[OperationMode]
    requires_source_image: bool = False
    supported_aspect_ratios: list[AspectRatio]
    aspect_ratio_fallbacks: dict[str, AspectRatio] = Field(default_factory=dict)
    advanced_parameters: list[AdvancedParameterSpec] = Field(default_factory=list)
    marketing_badges: list[str] = Field(default_factory=list)
