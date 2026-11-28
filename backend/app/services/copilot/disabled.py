from fastapi import HTTPException, status
from app.core.config import get_settings
from app.services.copilot.base import (
    CopilotBriefRequest,
    CopilotServiceProtocol,
    PromptSuggestion,
)


class DisabledCopilotService:
    """Default v1 implementation preserving fal.ai token budget."""

    @property
    def enabled(self) -> bool:
        return get_settings().copilot_enabled

    async def enhance_brief(self, req: CopilotBriefRequest) -> list[PromptSuggestion]:
        raise HTTPException(
            status_code=status.HTTP_501_NOT_IMPLEMENTED,
            detail=(
                "Creative Brief Copilot is disabled in v1 to preserve the API budget. "
                "Enable a CopilotServiceProtocol implementation in Phase 2."
            ),
        )


def get_copilot_service() -> CopilotServiceProtocol:
    return DisabledCopilotService()
