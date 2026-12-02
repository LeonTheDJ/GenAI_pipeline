import time
import uuid
from typing import Optional
from fastapi import APIRouter, Depends, File, Form, Header, HTTPException, UploadFile, status
from pydantic import BaseModel
from app.adapters.birefnet_rembg import (
    DEFAULT_REMOVE_BG_MODEL,
    REMOVE_BG_MODELS,
    remove_background_fal,
)
from app.adapters.registry import model_registry
from app.adapters.upscale import (
    DEFAULT_UPSCALE_MODEL,
    UPSCALE_MODELS,
    upscale_image_fal,
)
from app.core.security import KeyStatusResponse, inspect_key_status, resolve_fal_key
from app.schemas.generation import (
    BakeImageRequest,
    DraftNodeCreateRequest,
    DraftNodeUpdateRequest,
    EdgeConnectRequest,
    GenerationNode,
    GenerationResponse,
    RemoveBgRequest,
    SessionCreateRequest,
    SessionGraph,
    SessionPatchRequest,
    SessionRestoreRequest,
    SessionSummary,
    UnifiedGenerationRequest,
    UpscaleRequest,
)
from app.schemas.models import ModelDescriptor
from app.services.cost_tracker import BudgetSummary, cost_tracker
from app.services.storage import ACTIVE_RUNNING_NODES, session_storage, utc_now_iso


router = APIRouter(prefix="/api")

UTILITY_OPERATIONS = {
    "upload",
    "text",
    "add_text_styled",
    "color_correct",
    "blur",
    "transform",
    "remove_bg",
    "upscale",
    "blend",
}


class KeyVerifyRequest(BaseModel):
    api_key: Optional[str] = None


def _operation_title(operation: str) -> str:
    return {
        "generate": "Base Generation",
        "edit": "Instructional Edit",
        "variation": "Style Variation",
        "upload": "Load Image",
        "text": "Text Prompt",
        "add_text_styled": "Add Text Styled",
        "color_correct": "Color Correct",
        "blur": "Blur",
        "transform": "Transform",
        "remove_bg": "Remove Background",
        "upscale": "Upscale Image",
        "blend": "Blend Images",
    }.get(operation, "Generation")


@router.get("/health")
async def health_check() -> dict[str, str]:
    return {"status": "ok"}


@router.get("/config", response_model=KeyStatusResponse)
async def get_runtime_config(
    x_fal_key: Optional[str] = Header(default=None, alias="X-Fal-Key"),
) -> KeyStatusResponse:
    return inspect_key_status(x_fal_key)


@router.post("/copilot/enhance")
async def copilot_enhance_disabled() -> None:
    raise HTTPException(
        status_code=status.HTTP_501_NOT_IMPLEMENTED,
        detail="Copilot prompt enhancement is disabled in v1.",
    )


@router.get("/budget", response_model=BudgetSummary)
async def get_budget_summary() -> BudgetSummary:
    return cost_tracker.get_summary()


@router.post("/settings/verify-key", response_model=KeyStatusResponse)
async def verify_api_key(
    body: KeyVerifyRequest,
    x_fal_key: Optional[str] = Header(default=None, alias="X-Fal-Key"),
) -> KeyStatusResponse:
    candidate = body.api_key if body.api_key is not None else x_fal_key
    status_info = inspect_key_status(candidate)
    if not status_info.configured:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No usable API key found. Enter a valid fal.ai key or configure FAL_KEY in .env.",
        )
    return status_info


@router.get("/models", response_model=list[ModelDescriptor])
async def list_models() -> list[ModelDescriptor]:
    return model_registry.list_descriptors()


@router.get("/sessions", response_model=list[SessionSummary])
async def list_sessions() -> list[SessionSummary]:
    return session_storage.list_sessions()


@router.post("/sessions", response_model=SessionGraph, status_code=status.HTTP_201_CREATED)
async def create_session(req: SessionCreateRequest) -> SessionGraph:
    return session_storage.create_session(req.name)


@router.get("/sessions/{session_id}", response_model=SessionGraph)
async def get_session(session_id: str) -> SessionGraph:
    session = session_storage.get_session(session_id)
    if not session:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Session not found.")
    return session


@router.patch("/sessions/{session_id}", response_model=SessionGraph)
async def patch_session(session_id: str, req: SessionPatchRequest) -> SessionGraph:
    updated = session_storage.patch_session(session_id, req)
    if not updated:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Session not found.")
    return updated


@router.put("/sessions/{session_id}/restore", response_model=SessionGraph)
async def restore_session(session_id: str, req: SessionRestoreRequest) -> SessionGraph:
    updated = session_storage.restore_session(session_id, req)
    if not updated:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Session not found.")
    return updated


@router.delete("/sessions/{session_id}")
async def delete_session(session_id: str) -> dict[str, bool]:
    deleted = session_storage.delete_session(session_id)
    if not deleted:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Session not found.")
    return {"deleted": True}


@router.post("/sessions/{session_id}/nodes", response_model=GenerationResponse, status_code=status.HTTP_201_CREATED)
async def create_draft_node(session_id: str, req: DraftNodeCreateRequest) -> GenerationResponse:
    session = session_storage.get_session(session_id)
    if not session:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Session not found.")

    is_utility = req.operation in UTILITY_OPERATIONS
    parent_node = (
        next((n for n in session.nodes if n.id == req.parent_node_id), None)
        if req.parent_node_id
        else None
    )
    is_text_parent = parent_node is not None and parent_node.operation == "text"
    is_text_target = req.target_handle == "text" or is_text_parent
    effective_parent_id = None if is_text_target else req.parent_node_id
    effective_source_handle = req.source_handle or ("text" if is_text_parent else None)
    effective_target_handle = req.target_handle or (
        "text"
        if is_text_parent
        else ("image" if not is_utility and effective_parent_id else None)
    )

    step_idx = session_storage.allocate_step_index(session)
    node_id = f"node_{uuid.uuid4().hex[:10]}"
    pos = req.position or session_storage.compute_next_position(session, req.parent_node_id)
    source_preview = (
        None
        if is_text_target
        else (req.source_image_url or (parent_node.image_url if parent_node else None))
    )

    if is_utility:
        image_url = None
        width = None
        height = None
        if req.baked_image_data_url:
            image_url, width, height = session_storage.save_data_url_to_asset(
                req.baked_image_data_url, node_id
            )
        draft = GenerationNode(
            id=node_id,
            session_id=session.id,
            parent_node_id=effective_parent_id,
            step_index=step_idx,
            label=f"Step {step_idx} • {_operation_title(req.operation)}",
            operation=req.operation,
            status="completed"
            if (
                req.operation in {"text", "add_text_styled", "color_correct", "blur", "transform", "blend"}
                and (image_url or req.operation == "text")
            )
            else "draft",
            model_id="local-tool",
            model_name=_operation_title(req.operation),
            provider="Local Client / CPU",
            cost_tier="budget",
            estimated_cost_eur=0.0,
            prompt=req.prompt,
            aspect_ratio=req.aspect_ratio,
            effective_aspect_ratio=req.aspect_ratio,
            source_image_url=source_preview,
            image_url=image_url,
            mask_url=req.mask_url,
            width=width,
            height=height,
            parameters=req.parameters,
            tool_params=req.tool_params,
            created_at=utc_now_iso(),
            position=pos,
        )
    else:
        try:
            adapter = model_registry.get_adapter(req.model_id)
        except (KeyError, PermissionError) as exc:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

        effective_ratio, ratio_note = adapter.resolve_aspect_ratio(req.aspect_ratio)
        draft = GenerationNode(
            id=node_id,
            session_id=session.id,
            parent_node_id=effective_parent_id,
            step_index=step_idx,
            label=f"Step {step_idx} • {_operation_title(req.operation)}",
            operation=req.operation,
            status="draft",
            model_id=adapter.descriptor.id,
            model_name=adapter.descriptor.name,
            provider=adapter.descriptor.provider,
            cost_tier=adapter.descriptor.cost_tier,
            estimated_cost_eur=adapter.descriptor.estimated_cost_eur,
            prompt=req.prompt,
            aspect_ratio=req.aspect_ratio,
            effective_aspect_ratio=effective_ratio,
            aspect_ratio_note=ratio_note,
            source_image_url=source_preview,
            parameters=req.parameters,
            tool_params=req.tool_params,
            created_at=utc_now_iso(),
            position=pos,
        )

    session.nodes.append(draft)
    session_storage.ensure_edge(
        session,
        req.parent_node_id,
        draft.id,
        req.operation,
        source_handle=effective_source_handle,
        target_handle=effective_target_handle,
    )
    session.selected_node_id = draft.id
    session_storage.save_session(session)
    return GenerationResponse(node=draft, session=session)


@router.patch("/sessions/{session_id}/nodes/{node_id}", response_model=GenerationResponse)
async def update_node(
    session_id: str, node_id: str, req: DraftNodeUpdateRequest
) -> GenerationResponse:
    session = session_storage.get_session(session_id)
    if not session:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Session not found.")

    node = next((n for n in session.nodes if n.id == node_id), None)
    if not node:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Node not found.")

    if req.model_id is not None and node.operation not in UTILITY_OPERATIONS:
        try:
            adapter = model_registry.get_adapter(req.model_id)
        except (KeyError, PermissionError) as exc:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
        node.model_id = adapter.descriptor.id
        node.model_name = adapter.descriptor.name
        node.provider = adapter.descriptor.provider
        node.cost_tier = adapter.descriptor.cost_tier
        node.estimated_cost_eur = adapter.descriptor.estimated_cost_eur

    if req.operation is not None and req.operation != node.operation:
        old_default_prefix = f"Step {node.step_index} •"
        node.operation = req.operation
        if node.label.startswith(old_default_prefix):
            node.label = f"Step {node.step_index} • {_operation_title(req.operation)}"
    if req.label is not None:
        cleaned_label = req.label.strip()
        node.label = (
            cleaned_label
            if cleaned_label
            else f"Step {node.step_index} • {_operation_title(node.operation)}"
        )
    if req.is_favorite is not None:
        node.is_favorite = req.is_favorite
    if req.prompt is not None:
        node.prompt = req.prompt
        if node.operation == "text":
            downstream_ids = {
                e.target
                for e in session.edges
                if e.source == node.id and e.target_handle == "text"
            }
            for downstream in session.nodes:
                if downstream.id in downstream_ids:
                    downstream.prompt = req.prompt
                    if downstream.operation == "add_text_styled":
                        downstream.tool_params = {
                            **(downstream.tool_params or {}),
                            "text": req.prompt,
                        }
    if req.aspect_ratio is not None:
        node.aspect_ratio = req.aspect_ratio
        if node.operation not in UTILITY_OPERATIONS:
            adapter = model_registry.get_adapter(node.model_id)
            eff, note = adapter.resolve_aspect_ratio(req.aspect_ratio)
            node.effective_aspect_ratio = eff
            node.aspect_ratio_note = note
        else:
            node.effective_aspect_ratio = req.aspect_ratio
    if req.source_image_url is not None:
        node.source_image_url = req.source_image_url
    if req.mask_url is not None:
        node.mask_url = req.mask_url
    if req.parameters is not None:
        node.parameters = req.parameters
    if req.tool_params is not None:
        node.tool_params = req.tool_params
    if req.baked_image_data_url is not None:
        img_url, width, height = session_storage.save_data_url_to_asset(
            req.baked_image_data_url, node.id
        )
        node.image_url = img_url
        node.width = width
        node.height = height
        node.status = "completed"
    if req.position is not None:
        node.position = req.position

    session_storage.save_session(session)
    return GenerationResponse(node=node, session=session)


@router.delete("/sessions/{session_id}/nodes/{node_id}", response_model=SessionGraph)
async def delete_node(session_id: str, node_id: str) -> SessionGraph:
    session = session_storage.get_session(session_id)
    if not session:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Session not found.")

    session.nodes = [n for n in session.nodes if n.id != node_id]
    session.edges = [
        e for e in session.edges if e.source != node_id and e.target != node_id
    ]
    if session.selected_node_id == node_id:
        session.selected_node_id = session.nodes[-1].id if session.nodes else None
    return session_storage.save_session(session)


@router.post("/uploads", response_model=GenerationResponse, status_code=status.HTTP_201_CREATED)
async def upload_reference_image(
    file: UploadFile = File(...),
    session_id: Optional[str] = Form(default=None),
) -> GenerationResponse:
    raw = await file.read()
    try:
        node, session = session_storage.save_uploaded_reference(
            session_id=session_id,
            filename=file.filename or "reference.png",
            content_type=file.content_type or "image/png",
            raw_bytes=raw,
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    return GenerationResponse(node=node, session=session)


@router.post("/generate", response_model=GenerationResponse)
async def generate_image(
    req: UnifiedGenerationRequest,
    api_key: str = Depends(resolve_fal_key),
) -> GenerationResponse:
    try:
        adapter = model_registry.get_adapter(req.model_id)
    except PermissionError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except KeyError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    session = session_storage.get_or_create_session(req.session_id)
    existing_node = (
        next((n for n in session.nodes if n.id == req.node_id), None)
        if req.node_id
        else None
    )

    # For existing canvas nodes, prefer the active wired non-text incoming edge as source of truth
    effective_parent_id = req.parent_node_id
    effective_prompt = req.prompt.strip()
    if existing_node:
        node_by_id = {n.id: n for n in session.nodes}
        wired_image_edge = next(
            (
                e
                for e in reversed(session.edges)
                if e.target == existing_node.id
                and e.source in node_by_id
                and node_by_id[e.source].operation != "text"
                and e.target_handle in (None, "image", "input", "image_1")
            ),
            None,
        )
        wired_text_edge = next(
            (
                e
                for e in reversed(session.edges)
                if e.target == existing_node.id
                and e.source in node_by_id
                and node_by_id[e.source].operation == "text"
                and e.target_handle == "text"
            ),
            None,
        )
        if wired_image_edge:
            effective_parent_id = wired_image_edge.source
        elif not wired_image_edge and existing_node.parent_node_id is None and not req.source_image_url:
            effective_parent_id = None

        if wired_text_edge:
            text_node = node_by_id[wired_text_edge.source]
            if text_node.prompt.strip():
                effective_prompt = text_node.prompt.strip()

    req_for_adapter = req.model_copy(update={"prompt": effective_prompt})

    parent_node = (
        next((n for n in session.nodes if n.id == effective_parent_id), None)
        if effective_parent_id
        else None
    )

    resolved_source_for_fal = session_storage.resolve_source_image_for_fal(
        req.source_image_url, parent_node
    )
    display_source_url = req.source_image_url or (parent_node.image_url if parent_node else None)

    try:
        adapter.validate_request(req_for_adapter, resolved_source_for_fal)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    effective_ratio, ratio_note = adapter.resolve_aspect_ratio(req.aspect_ratio)

    if existing_node:
        target_node = existing_node
        target_node.parent_node_id = effective_parent_id
        if target_node.label.startswith(f"Step {target_node.step_index} •"):
            target_node.label = f"Step {target_node.step_index} • {_operation_title(req.operation)}"
        target_node.operation = req.operation
        target_node.model_id = adapter.descriptor.id
        target_node.model_name = adapter.descriptor.name
        target_node.provider = adapter.descriptor.provider
        target_node.cost_tier = adapter.descriptor.cost_tier
        target_node.estimated_cost_eur = adapter.descriptor.estimated_cost_eur
        target_node.prompt = effective_prompt
        target_node.aspect_ratio = req.aspect_ratio
        target_node.effective_aspect_ratio = effective_ratio
        target_node.aspect_ratio_note = ratio_note
        target_node.source_image_url = display_source_url
        target_node.parameters = req.parameters
        target_node.status = "running"
        target_node.error_message = None
        if req.position:
            target_node.position = req.position
    else:
        step_idx = session_storage.allocate_step_index(session)
        node_id = f"node_{uuid.uuid4().hex[:10]}"
        pos = req.position or session_storage.compute_next_position(session, req.parent_node_id)
        target_node = GenerationNode(
            id=node_id,
            session_id=session.id,
            parent_node_id=req.parent_node_id,
            step_index=step_idx,
            label=f"Step {step_idx} • {_operation_title(req.operation)}",
            operation=req.operation,
            status="running",
            model_id=adapter.descriptor.id,
            model_name=adapter.descriptor.name,
            provider=adapter.descriptor.provider,
            cost_tier=adapter.descriptor.cost_tier,
            estimated_cost_eur=adapter.descriptor.estimated_cost_eur,
            prompt=effective_prompt,
            aspect_ratio=req.aspect_ratio,
            effective_aspect_ratio=effective_ratio,
            aspect_ratio_note=ratio_note,
            source_image_url=display_source_url,
            parameters=req.parameters,
            created_at=utc_now_iso(),
            position=pos,
        )
        session.nodes.append(target_node)

    if effective_parent_id:
        session_storage.ensure_edge(
            session,
            effective_parent_id,
            target_node.id,
            req.operation,
            target_handle="image",
        )
    session.selected_node_id = target_node.id
    session_storage.save_session(session)

    start_ts = time.perf_counter()
    ACTIVE_RUNNING_NODES.add(target_node.id)
    try:
        output = await adapter.execute(
            req=req_for_adapter,
            api_key=api_key,
            resolved_source_image=resolved_source_for_fal,
        )
        mirrored_url = await session_storage.mirror_remote_image(
            output.remote_image_url, target_node.id
        )
        target_node.status = "completed"
        target_node.remote_image_url = output.remote_image_url
        target_node.image_url = mirrored_url
        target_node.width = output.width
        target_node.height = output.height
        target_node.seed = output.seed
        target_node.normalized_fal_arguments = output.normalized_arguments
        target_node.effective_aspect_ratio = output.effective_aspect_ratio
        target_node.aspect_ratio_note = output.aspect_ratio_note
        target_node.duration_ms = int((time.perf_counter() - start_ts) * 1000)
        session_storage.save_session(session)

        cost_tracker.record_generation(
            timestamp=target_node.created_at,
            session_id=session.id,
            node_id=target_node.id,
            model_id=target_node.model_id,
            model_name=target_node.model_name,
            cost_tier=target_node.cost_tier,
            estimated_cost_eur=target_node.estimated_cost_eur,
            duration_ms=target_node.duration_ms,
            aspect_ratio=target_node.effective_aspect_ratio,
        )

        return GenerationResponse(node=target_node, session=session)
    except Exception as exc:
        target_node.status = "error"
        target_node.error_message = str(exc)
        target_node.duration_ms = int((time.perf_counter() - start_ts) * 1000)
        session_storage.save_session(session)
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Model generation failed ({adapter.descriptor.name}): {exc}",
        ) from exc
    finally:
        ACTIVE_RUNNING_NODES.discard(target_node.id)


@router.post("/sessions/{session_id}/edges", response_model=SessionGraph)
async def connect_edges(session_id: str, req: EdgeConnectRequest) -> SessionGraph:
    session = session_storage.get_session(session_id)
    if not session:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Session not found.")
    source_node = next((n for n in session.nodes if n.id == req.source), None)
    target_node = next((n for n in session.nodes if n.id == req.target), None)
    if source_node and target_node:
        if source_node.operation == "text" and req.target_handle not in (None, "text"):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Text nodes can only connect to a 'text' input handle.",
            )
        if source_node.operation != "text" and req.target_handle == "text":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Only Text nodes can connect to a 'text' input handle.",
            )

    session_storage.ensure_edge(
        session,
        req.source,
        req.target,
        req.operation,
        source_handle=req.source_handle,
        target_handle=req.target_handle,
    )
    is_primary_image_handle = req.target_handle in (None, "input", "image", "image_1", "base_image")
    if (
        target_node
        and source_node
        and source_node.operation != "text"
        and is_primary_image_handle
    ):
        input_changed = target_node.parent_node_id != req.source
        target_node.parent_node_id = req.source
        if source_node.image_url:
            target_node.source_image_url = source_node.image_url
        if input_changed and target_node.operation in ("edit", "variation", "remove_bg", "upscale"):
            target_node.status = "draft"
            target_node.image_url = None
            target_node.remote_image_url = None
            target_node.mask_url = None
    elif (
        target_node
        and source_node
        and source_node.operation == "text"
        and req.target_handle == "text"
    ):
        target_node.prompt = source_node.prompt
        if target_node.operation == "add_text_styled":
            target_node.tool_params = {**(target_node.tool_params or {}), "text": source_node.prompt}
    return session_storage.save_session(session)


@router.delete("/sessions/{session_id}/edges/{edge_id}", response_model=SessionGraph)
async def disconnect_edge(session_id: str, edge_id: str) -> SessionGraph:
    session = session_storage.get_session(session_id)
    if not session:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Session not found.")
    removed_edges = [e for e in session.edges if e.id == edge_id]
    session.edges = [e for e in session.edges if e.id != edge_id]
    for rem in removed_edges:
        target_node = next((n for n in session.nodes if n.id == rem.target), None)
        is_image_handle = rem.target_handle in (None, "input", "image", "image_1", "base_image")
        if target_node and is_image_handle and target_node.parent_node_id == rem.source:
            target_node.parent_node_id = None
            target_node.source_image_url = None
    return session_storage.save_session(session)


@router.post("/tools/remove-background", response_model=GenerationResponse)
async def tool_remove_background(
    req: RemoveBgRequest,
    api_key: str = Depends(resolve_fal_key),
) -> GenerationResponse:
    session = session_storage.get_session(req.session_id)
    if not session:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Session not found.")

    model_id = req.model_id or DEFAULT_REMOVE_BG_MODEL
    model_spec = REMOVE_BG_MODELS.get(model_id)
    if not model_spec:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported background removal model '{model_id}'.",
        )

    source_node = next((n for n in session.nodes if n.id == req.source_node_id), None)
    if not source_node or not source_node.image_url:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Source node must have a completed image.",
        )

    resolved_source_for_fal = session_storage.resolve_source_image_for_fal(None, source_node)
    if not resolved_source_for_fal:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Could not resolve source image for background removal.",
        )

    existing_node = (
        next((n for n in session.nodes if n.id == req.node_id), None)
        if req.node_id
        else None
    )
    if existing_node:
        target_node = existing_node
        target_node.parent_node_id = source_node.id
        target_node.source_image_url = source_node.image_url
        target_node.model_id = model_id
        target_node.model_name = model_spec["name"]
        target_node.provider = "fal.ai"
        target_node.cost_tier = "budget" if model_spec["cost_eur"] <= 0.005 else "studio"
        target_node.estimated_cost_eur = float(model_spec["cost_eur"])
        target_node.status = "running"
        target_node.error_message = None
    else:
        step_idx = session_storage.allocate_step_index(session)
        node_id = f"node_{uuid.uuid4().hex[:10]}"
        pos = req.position or session_storage.compute_next_position(session, source_node.id)
        target_node = GenerationNode(
            id=node_id,
            session_id=session.id,
            parent_node_id=source_node.id,
            step_index=step_idx,
            label=f"Step {step_idx} • Remove Background",
            operation="remove_bg",
            status="running",
            model_id=model_id,
            model_name=model_spec["name"],
            provider="fal.ai",
            cost_tier="budget" if model_spec["cost_eur"] <= 0.005 else "studio",
            estimated_cost_eur=float(model_spec["cost_eur"]),
            prompt="Salient background extraction",
            aspect_ratio=source_node.aspect_ratio,
            effective_aspect_ratio=source_node.effective_aspect_ratio,
            source_image_url=source_node.image_url,
            created_at=utc_now_iso(),
            position=pos,
        )
        session.nodes.append(target_node)

    session_storage.ensure_edge(session, source_node.id, target_node.id, "remove_bg")
    session.selected_node_id = target_node.id
    session_storage.save_session(session)

    start_ts = time.perf_counter()
    ACTIVE_RUNNING_NODES.add(target_node.id)
    try:
        cutout_bytes, mask_bytes, width, height, remote_url, _ = await remove_background_fal(
            resolved_source_for_fal, api_key, model_id=model_id
        )
        cutout_url = session_storage.save_raw_asset(cutout_bytes, f"{target_node.id}_cutout.png")
        mask_url = session_storage.save_raw_asset(mask_bytes, f"{target_node.id}_mask.png")

        target_node.status = "completed"
        target_node.remote_image_url = remote_url
        target_node.image_url = cutout_url
        target_node.mask_url = mask_url
        target_node.width = width
        target_node.height = height
        target_node.duration_ms = int((time.perf_counter() - start_ts) * 1000)
        session_storage.save_session(session)

        cost_tracker.record_generation(
            timestamp=target_node.created_at,
            session_id=session.id,
            node_id=target_node.id,
            model_id=target_node.model_id,
            model_name=target_node.model_name,
            cost_tier=target_node.cost_tier,
            estimated_cost_eur=target_node.estimated_cost_eur,
            duration_ms=target_node.duration_ms,
            aspect_ratio=target_node.effective_aspect_ratio,
        )

        return GenerationResponse(node=target_node, session=session)
    except Exception as exc:
        target_node.status = "error"
        target_node.error_message = str(exc)
        target_node.duration_ms = int((time.perf_counter() - start_ts) * 1000)
        session_storage.save_session(session)
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Background removal failed: {exc}",
        ) from exc
    finally:
        ACTIVE_RUNNING_NODES.discard(target_node.id)


@router.post("/tools/upscale", response_model=GenerationResponse)
async def tool_upscale_image(
    req: UpscaleRequest,
    api_key: str = Depends(resolve_fal_key),
) -> GenerationResponse:
    session = session_storage.get_session(req.session_id)
    if not session:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Session not found.")

    model_id = req.model_id or DEFAULT_UPSCALE_MODEL
    model_spec = UPSCALE_MODELS.get(model_id)
    if not model_spec:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported upscale model '{model_id}'.",
        )

    source_node = next((n for n in session.nodes if n.id == req.source_node_id), None)
    if not source_node or not source_node.image_url:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Source node must have a completed image.",
        )

    resolved_source_for_fal = session_storage.resolve_source_image_for_fal(None, source_node)
    if not resolved_source_for_fal:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Could not resolve source image for upscaling.",
        )

    source_bytes = await session_storage.load_image_bytes(source_node.image_url)

    existing_node = (
        next((n for n in session.nodes if n.id == req.node_id), None)
        if req.node_id
        else None
    )
    if existing_node:
        target_node = existing_node
        target_node.parent_node_id = source_node.id
        target_node.source_image_url = source_node.image_url
        target_node.model_id = model_id
        target_node.model_name = model_spec["name"]
        target_node.provider = "fal.ai"
        target_node.cost_tier = model_spec["tier"]
        target_node.estimated_cost_eur = float(model_spec["cost_eur"])
        target_node.status = "running"
        target_node.error_message = None
    else:
        step_idx = session_storage.allocate_step_index(session)
        node_id = f"node_{uuid.uuid4().hex[:10]}"
        pos = req.position or session_storage.compute_next_position(session, source_node.id)
        target_node = GenerationNode(
            id=node_id,
            session_id=session.id,
            parent_node_id=source_node.id,
            step_index=step_idx,
            label=f"Step {step_idx} • Upscale Image",
            operation="upscale",
            status="running",
            model_id=model_id,
            model_name=model_spec["name"],
            provider="fal.ai",
            cost_tier=model_spec["tier"],
            estimated_cost_eur=float(model_spec["cost_eur"]),
            prompt=f"Upscale to {req.target_width}x{req.target_height}",
            aspect_ratio=source_node.aspect_ratio,
            effective_aspect_ratio=source_node.effective_aspect_ratio,
            source_image_url=source_node.image_url,
            created_at=utc_now_iso(),
            position=pos,
        )
        session.nodes.append(target_node)

    session_storage.ensure_edge(session, source_node.id, target_node.id, "upscale")
    session.selected_node_id = target_node.id
    session_storage.save_session(session)

    start_ts = time.perf_counter()
    ACTIVE_RUNNING_NODES.add(target_node.id)
    try:
        upscaled_bytes, width, height, remote_url, arguments = await upscale_image_fal(
            source_bytes=source_bytes,
            resolved_source_image=resolved_source_for_fal,
            api_key=api_key,
            model_id=model_id,
            target_width=req.target_width,
            target_height=req.target_height,
        )
        upscaled_url = session_storage.save_raw_asset(upscaled_bytes, f"{target_node.id}_upscaled.png")

        target_node.status = "completed"
        target_node.remote_image_url = remote_url
        target_node.image_url = upscaled_url
        target_node.width = width
        target_node.height = height
        target_node.tool_params = {
            "target_width": width,
            "target_height": height,
            "requested_width": req.target_width,
            "requested_height": req.target_height,
        }
        target_node.normalized_fal_arguments = {
            k: v for k, v in arguments.items() if k != "image_url"
        }
        target_node.duration_ms = int((time.perf_counter() - start_ts) * 1000)
        session_storage.save_session(session)

        cost_tracker.record_generation(
            timestamp=target_node.created_at,
            session_id=session.id,
            node_id=target_node.id,
            model_id=target_node.model_id,
            model_name=target_node.model_name,
            cost_tier=target_node.cost_tier,
            estimated_cost_eur=target_node.estimated_cost_eur,
            duration_ms=target_node.duration_ms,
            aspect_ratio=target_node.effective_aspect_ratio,
        )

        return GenerationResponse(node=target_node, session=session)
    except ValueError as exc:
        target_node.status = "error"
        target_node.error_message = str(exc)
        target_node.duration_ms = int((time.perf_counter() - start_ts) * 1000)
        session_storage.save_session(session)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc
    except Exception as exc:
        target_node.status = "error"
        target_node.error_message = str(exc)
        target_node.duration_ms = int((time.perf_counter() - start_ts) * 1000)
        session_storage.save_session(session)
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Image upscale failed: {exc}",
        ) from exc
    finally:
        ACTIVE_RUNNING_NODES.discard(target_node.id)


@router.post("/tools/bake-image", response_model=GenerationResponse)
async def tool_bake_image(req: BakeImageRequest) -> GenerationResponse:
    session = session_storage.get_session(req.session_id)
    if not session:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Session not found.")
    node = next((n for n in session.nodes if n.id == req.node_id), None)
    if not node:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Node not found.")
    try:
        img_url, width, height = session_storage.save_data_url_to_asset(
            req.image_data_url, node.id
        )
        node.image_url = img_url
        node.width = width
        node.height = height
        node.status = "completed"
        session_storage.save_session(session)
        return GenerationResponse(node=node, session=session)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Failed to bake image: {exc}",
        ) from exc
