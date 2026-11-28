from typing import Protocol
from pydantic import BaseModel


class PromptSuggestion(BaseModel):
    title: str
    enhanced_prompt: str
    recommended_model_id: str
    rationale: str


class IterationSuggestion(BaseModel):
    label: str
    operation: str
    instruction: str
    recommended_model_id: str


class CopilotBriefRequest(BaseModel):
    brief: str
    target_model_id: str = "flux-schnell"


class CopilotServiceProtocol(Protocol):
    """Extension seam for Phase 2 LLM Creative Brief & Prompt Copilot."""

    @property
    def enabled(self) -> bool: ...

    async def enhance_brief(self, req: CopilotBriefRequest) -> list[PromptSuggestion]: ...
