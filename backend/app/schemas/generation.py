from typing import Any, Literal, Optional
from pydantic import BaseModel, Field
from app.schemas.models import AspectRatio, CostTier, OperationMode

NodeOperation = Literal[
    "generate",
    "edit",
    "variation",
    "upload",
    "text",
    "add_text_styled",
    "color_correct",
    "blur",
    "transform",
    "remove_bg",
    "upscale",
    "blend",
]


class AdvancedParametersInput(BaseModel):
    seed: Optional[int] = None
    guidance_scale: Optional[float] = Field(default=None, ge=0.0, le=20.0)
    strength: Optional[float] = Field(default=None, ge=0.05, le=1.0)
    num_inference_steps: Optional[int] = Field(default=None, ge=1, le=60)
    style_preset: Optional[str] = None
    negative_prompt: Optional[str] = None


class NodePosition(BaseModel):
    x: float
    y: float


class UnifiedGenerationRequest(BaseModel):
    session_id: Optional[str] = None
    node_id: Optional[str] = None
    parent_node_id: Optional[str] = None
    model_id: str
    operation: OperationMode = "generate"
    prompt: str = Field(..., min_length=1, max_length=4000)
    aspect_ratio: AspectRatio = "1:1"
    source_image_url: Optional[str] = None
    parameters: AdvancedParametersInput = Field(default_factory=AdvancedParametersInput)
    position: Optional[NodePosition] = None


class DraftNodeCreateRequest(BaseModel):
    parent_node_id: Optional[str] = None
    source_handle: Optional[str] = None
    target_handle: Optional[str] = None
    model_id: str = "sana"
    operation: NodeOperation = "generate"
    prompt: str = ""
    aspect_ratio: AspectRatio = "1:1"
    source_image_url: Optional[str] = None
    mask_url: Optional[str] = None
    parameters: AdvancedParametersInput = Field(default_factory=AdvancedParametersInput)
    tool_params: dict[str, Any] = Field(default_factory=dict)
    baked_image_data_url: Optional[str] = None
    position: Optional[NodePosition] = None


class DraftNodeUpdateRequest(BaseModel):
    label: Optional[str] = Field(default=None, max_length=120)
    is_favorite: Optional[bool] = None
    model_id: Optional[str] = None
    operation: Optional[NodeOperation] = None
    prompt: Optional[str] = None
    aspect_ratio: Optional[AspectRatio] = None
    source_image_url: Optional[str] = None
    mask_url: Optional[str] = None
    parameters: Optional[AdvancedParametersInput] = None
    tool_params: Optional[dict[str, Any]] = None
    baked_image_data_url: Optional[str] = None
    position: Optional[NodePosition] = None


class GenerationNode(BaseModel):
    id: str
    session_id: str
    parent_node_id: Optional[str] = None
    step_index: int
    label: str
    is_favorite: bool = False
    operation: NodeOperation
    status: Literal["draft", "running", "completed", "error"]
    model_id: str
    model_name: str
    provider: str
    cost_tier: CostTier
    estimated_cost_eur: float
    prompt: str
    aspect_ratio: str
    effective_aspect_ratio: str
    aspect_ratio_note: Optional[str] = None
    source_image_url: Optional[str] = None
    image_url: Optional[str] = None
    mask_url: Optional[str] = None
    remote_image_url: Optional[str] = None
    width: Optional[int] = None
    height: Optional[int] = None
    seed: Optional[int] = None
    parameters: AdvancedParametersInput = Field(default_factory=AdvancedParametersInput)
    tool_params: dict[str, Any] = Field(default_factory=dict)
    normalized_fal_arguments: dict[str, Any] = Field(default_factory=dict)
    duration_ms: Optional[int] = None
    created_at: str
    position: Optional[NodePosition] = None
    error_message: Optional[str] = None


class LineageEdge(BaseModel):
    id: str
    source: str
    target: str
    source_handle: Optional[str] = None
    target_handle: Optional[str] = None
    operation: str


class EdgeConnectRequest(BaseModel):
    source: str
    target: str
    source_handle: Optional[str] = None
    target_handle: Optional[str] = None
    operation: str = "wire"


class RemoveBgRequest(BaseModel):
    session_id: str
    source_node_id: str
    node_id: Optional[str] = None
    model_id: str = "fal-ai/birefnet"
    position: Optional[NodePosition] = None


class UpscaleRequest(BaseModel):
    session_id: str
    source_node_id: str
    node_id: Optional[str] = None
    model_id: str = "fal-ai/esrgan"
    target_width: int = Field(..., ge=64, le=16384)
    target_height: int = Field(..., ge=64, le=16384)
    position: Optional[NodePosition] = None


class BakeImageRequest(BaseModel):
    session_id: str
    node_id: str
    image_data_url: str


class SessionGraph(BaseModel):
    id: str
    name: str
    created_at: str
    updated_at: str
    nodes: list[GenerationNode] = Field(default_factory=list)
    edges: list[LineageEdge] = Field(default_factory=list)
    selected_node_id: Optional[str] = None
    next_step_index: int = 1


class SessionSummary(BaseModel):
    id: str
    name: str
    created_at: str
    updated_at: str
    node_count: int
    preview_image_url: Optional[str] = None


class SessionCreateRequest(BaseModel):
    name: str = Field(default="New Campaign Session", min_length=1, max_length=120)


class SessionPatchRequest(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=120)
    selected_node_id: Optional[str] = None
    node_positions: Optional[dict[str, NodePosition]] = None


class SessionRestoreRequest(BaseModel):
    nodes: list[GenerationNode] = Field(default_factory=list)
    edges: list[LineageEdge] = Field(default_factory=list)
    selected_node_id: Optional[str] = None
    next_step_index: Optional[int] = Field(default=None, ge=1)


class GenerationResponse(BaseModel):
    node: GenerationNode
    session: SessionGraph
