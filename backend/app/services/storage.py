import base64
import json
import mimetypes
import shutil
import sys
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional
import httpx
from app.core.config import BACKEND_DIR, get_settings
from app.schemas.generation import (
    GenerationNode,
    LineageEdge,
    NodePosition,
    SessionGraph,
    SessionPatchRequest,
    SessionRestoreRequest,
    SessionSummary,
)


ALLOWED_UPLOAD_MIMES = {
    "image/png": ".png",
    "image/jpeg": ".jpg",
    "image/jpg": ".jpg",
    "image/webp": ".webp",
}

ACTIVE_RUNNING_NODES: set[str] = set()


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def resolve_seed_dir() -> Path:
    meipass = getattr(sys, "_MEIPASS", None)
    if meipass:
        return Path(meipass) / "backend" / "seed_data"
    return BACKEND_DIR / "seed_data"


def seed_example_data() -> None:
    """Copy bundled seed sessions and assets into the active data directory if missing."""
    seed_dir = resolve_seed_dir()
    if not seed_dir.is_dir():
        return

    settings = get_settings()
    seed_sessions = seed_dir / "sessions"
    if seed_sessions.is_dir():
        for src in seed_sessions.glob("*.json"):
            dest = settings.sessions_dir / src.name
            if not dest.exists():
                shutil.copy2(src, dest)

    seed_assets = seed_dir / "assets"
    if seed_assets.is_dir():
        for src in seed_assets.iterdir():
            if src.is_file():
                dest = settings.assets_dir / src.name
                if not dest.exists():
                    shutil.copy2(src, dest)


class SessionStorageService:
    def _session_path(self, session_id: str) -> Path:
        safe_id = "".join(c for c in session_id if c.isalnum() or c in ("-", "_"))
        return get_settings().sessions_dir / f"{safe_id}.json"

    def list_sessions(self) -> list[SessionSummary]:
        sessions_dir = get_settings().sessions_dir
        summaries: list[SessionSummary] = []
        for path in sessions_dir.glob("*.json"):
            try:
                raw = json.loads(path.read_text(encoding="utf-8"))
                graph = SessionGraph.model_validate(raw)
                preview_url = next(
                    (
                        n.image_url
                        for n in reversed(graph.nodes)
                        if n.status == "completed" and n.image_url
                    ),
                    None,
                )
                summaries.append(
                    SessionSummary(
                        id=graph.id,
                        name=graph.name,
                        created_at=graph.created_at,
                        updated_at=graph.updated_at,
                        node_count=len(graph.nodes),
                        preview_image_url=preview_url,
                    )
                )
            except Exception:
                continue

        if not summaries:
            default_session = self.create_session("Campaign Concept Workspace")
            summaries.append(
                SessionSummary(
                    id=default_session.id,
                    name=default_session.name,
                    created_at=default_session.created_at,
                    updated_at=default_session.updated_at,
                    node_count=0,
                    preview_image_url=None,
                )
            )

        summaries.sort(key=lambda s: s.updated_at, reverse=True)
        return summaries

    def create_session(self, name: str = "New Campaign Session") -> SessionGraph:
        now = utc_now_iso()
        session = SessionGraph(
            id=f"sess_{uuid.uuid4().hex[:10]}",
            name=name.strip() or "New Campaign Session",
            created_at=now,
            updated_at=now,
            nodes=[],
            edges=[],
            selected_node_id=None,
        )
        self.save_session(session)
        return session

    def get_session(self, session_id: str) -> Optional[SessionGraph]:
        path = self._session_path(session_id)
        if not path.exists():
            return None
        raw = json.loads(path.read_text(encoding="utf-8"))
        graph = SessionGraph.model_validate(raw)

        # Auto-recover orphaned 'running' nodes left behind by server restart or crash
        changed = False
        for node in graph.nodes:
            if node.status == "running" and node.id not in ACTIVE_RUNNING_NODES:
                node.status = "error"
                node.error_message = (
                    "Execution was interrupted (server restart or timeout). Click Run to retry."
                )
                changed = True
        if changed:
            self.save_session(graph)

        return graph

    def get_or_create_session(self, session_id: Optional[str]) -> SessionGraph:
        if session_id:
            existing = self.get_session(session_id)
            if existing:
                return existing
        summaries = self.list_sessions()
        first = self.get_session(summaries[0].id)
        assert first is not None
        return first

    def save_session(self, session: SessionGraph) -> SessionGraph:
        session.updated_at = utc_now_iso()
        # Redact oversized base64 data URIs from normalized_fal_arguments to keep session JSON lightweight
        for node in session.nodes:
            if node.normalized_fal_arguments:
                for k, v in list(node.normalized_fal_arguments.items()):
                    if isinstance(v, str) and len(v) > 256 and v.startswith("data:image/"):
                        node.normalized_fal_arguments[k] = "[inline-base64-image]"

        path = self._session_path(session.id)
        path.write_text(
            session.model_dump_json(indent=2),
            encoding="utf-8",
        )
        return session

    def patch_session(
        self, session_id: str, patch: SessionPatchRequest
    ) -> Optional[SessionGraph]:
        session = self.get_session(session_id)
        if not session:
            return None
        if patch.name is not None:
            session.name = patch.name.strip()
        if patch.selected_node_id is not None:
            session.selected_node_id = patch.selected_node_id
        if patch.node_positions:
            for node in session.nodes:
                if node.id in patch.node_positions:
                    node.position = patch.node_positions[node.id]
        return self.save_session(session)

    def restore_session(
        self, session_id: str, payload: SessionRestoreRequest
    ) -> Optional[SessionGraph]:
        session = self.get_session(session_id)
        if not session:
            return None
        restored_nodes = [
            node.model_copy(update={"session_id": session.id}) for node in payload.nodes
        ]
        max_step = max((n.step_index for n in restored_nodes), default=0)
        session.nodes = restored_nodes
        session.edges = list(payload.edges)
        session.selected_node_id = payload.selected_node_id
        session.next_step_index = max(
            payload.next_step_index or session.next_step_index,
            max_step + 1,
        )
        return self.save_session(session)

    def delete_session(self, session_id: str) -> bool:
        path = self._session_path(session_id)
        if path.exists():
            path.unlink()
            return True
        return False

    def compute_next_position(
        self,
        session: SessionGraph,
        parent_node_id: Optional[str],
    ) -> NodePosition:
        if parent_node_id:
            parent = next((n for n in session.nodes if n.id == parent_node_id), None)
            siblings = [n for n in session.nodes if n.parent_node_id == parent_node_id]
            if parent and parent.position:
                offset_index = len(siblings)
                vertical_shift = (
                    0
                    if offset_index == 0
                    else ((offset_index + 1) // 2)
                    * 390
                    * (1 if offset_index % 2 == 1 else -1)
                )
                return NodePosition(
                    x=parent.position.x + 430,
                    y=parent.position.y + vertical_shift,
                )
        roots = [n for n in session.nodes if not n.parent_node_id]
        return NodePosition(x=80.0, y=80.0 + len(roots) * 420.0)

    def ensure_edge(
        self,
        session: SessionGraph,
        parent_node_id: Optional[str],
        target_node_id: str,
        operation: str,
        source_handle: Optional[str] = None,
        target_handle: Optional[str] = None,
    ) -> None:
        def _canonical_slot(h: Optional[str]) -> str:
            if h in ("image_2", "layer_image"):
                return "image_2"
            if h == "mask":
                return "mask"
            if h == "text":
                return "text"
            return "primary"

        incoming_slot = _canonical_slot(target_handle)
        # Replace any existing edge occupying the same canonical target slot
        session.edges = [
            e
            for e in session.edges
            if not (e.target == target_node_id and _canonical_slot(e.target_handle) == incoming_slot)
        ]
        if parent_node_id:
            handle_suffix = f"_{target_handle}" if target_handle else ""
            edge_id = f"edge_{parent_node_id}_{target_node_id}{handle_suffix}"
            session.edges.append(
                LineageEdge(
                    id=edge_id,
                    source=parent_node_id,
                    target=target_node_id,
                    source_handle=source_handle,
                    target_handle=target_handle,
                    operation=operation,
                )
            )

    def save_data_url_to_asset(
        self, data_url: str, filename_prefix: str
    ) -> tuple[str, Optional[int], Optional[int]]:
        if not data_url.startswith("data:image/"):
            raise ValueError("Expected a valid image data URL.")
        header, b64_data = data_url.split(",", 1)
        mime = header.split(";")[0].replace("data:", "")
        ext = ALLOWED_UPLOAD_MIMES.get(mime, ".png")
        file_name = f"{filename_prefix}{ext}"
        raw_bytes = base64.b64decode(b64_data)
        target_path = get_settings().assets_dir / file_name
        target_path.write_bytes(raw_bytes)
        width: Optional[int] = None
        height: Optional[int] = None
        try:
            from PIL import Image
            import io

            with Image.open(io.BytesIO(raw_bytes)) as img:
                width, height = img.size
        except Exception:
            pass
        ver = int(datetime.now(timezone.utc).timestamp() * 1000)
        return f"/assets/{file_name}?v={ver}", width, height

    def save_raw_asset(self, raw_bytes: bytes, file_name: str) -> str:
        target_path = get_settings().assets_dir / file_name
        target_path.write_bytes(raw_bytes)
        ver = int(datetime.now(timezone.utc).timestamp() * 1000)
        return f"/assets/{file_name}?v={ver}"

    async def load_image_bytes(self, image_url: str) -> bytes:
        if image_url.startswith("data:image/"):
            _, b64_data = image_url.split(",", 1)
            return base64.b64decode(b64_data)
        asset_prefix = "/assets/"
        idx = image_url.find(asset_prefix)
        if idx != -1:
            file_name = image_url[idx + len(asset_prefix) :].split("?")[0]
            local_file = get_settings().assets_dir / file_name
            if local_file.exists():
                return local_file.read_bytes()
        if image_url.startswith("http://") or image_url.startswith("https://"):
            async with httpx.AsyncClient(timeout=30.0, follow_redirects=True) as client:
                resp = await client.get(image_url)
                resp.raise_for_status()
                return resp.content
        raise ValueError(f"Could not resolve image source: {image_url}")

    async def mirror_remote_image(self, remote_url: str, node_id: str) -> str:
        settings = get_settings()
        if not settings.mirror_remote_images:
            return remote_url

        assets_dir = settings.assets_dir
        if remote_url.startswith("data:image/"):
            header, b64_data = remote_url.split(",", 1)
            mime = header.split(";")[0].replace("data:", "")
            ext = ALLOWED_UPLOAD_MIMES.get(mime, ".png")
            file_name = f"{node_id}{ext}"
            (assets_dir / file_name).write_bytes(base64.b64decode(b64_data))
            ver = int(datetime.now(timezone.utc).timestamp() * 1000)
            return f"/assets/{file_name}?v={ver}"

        if remote_url.startswith("/assets/") or "localhost" in remote_url or "127.0.0.1" in remote_url:
            return remote_url

        try:
            async with httpx.AsyncClient(timeout=30.0, follow_redirects=True) as client:
                resp = await client.get(remote_url)
                resp.raise_for_status()
                content_type = resp.headers.get("content-type", "image/jpeg").split(";")[0].strip()
                ext = ALLOWED_UPLOAD_MIMES.get(content_type) or mimetypes.guess_extension(content_type) or ".jpg"
                file_name = f"{node_id}{ext}"
                (assets_dir / file_name).write_bytes(resp.content)
                ver = int(datetime.now(timezone.utc).timestamp() * 1000)
                return f"/assets/{file_name}?v={ver}"
        except Exception:
            return remote_url

    def resolve_source_image_for_fal(
        self,
        explicit_source_url: Optional[str],
        parent_node: Optional[GenerationNode],
    ) -> Optional[str]:
        candidate = explicit_source_url
        if not candidate and parent_node:
            if (
                parent_node.remote_image_url
                and not parent_node.remote_image_url.startswith("/assets/")
                and "localhost" not in parent_node.remote_image_url
                and "127.0.0.1" not in parent_node.remote_image_url
            ):
                return parent_node.remote_image_url
            candidate = parent_node.image_url or parent_node.remote_image_url

        if not candidate:
            return None

        # Convert local /assets/ files into inline base64 data URIs so fal.ai cloud servers can read them directly
        asset_prefix = "/assets/"
        idx = candidate.find(asset_prefix)
        if idx != -1:
            file_name = candidate[idx + len(asset_prefix) :].split("?")[0]
            local_file = get_settings().assets_dir / file_name
            if local_file.exists():
                mime, _ = mimetypes.guess_type(str(local_file))
                mime = mime or "image/png"
                b64 = base64.b64encode(local_file.read_bytes()).decode("ascii")
                return f"data:{mime};base64,{b64}"

        return candidate

    def allocate_step_index(self, session: SessionGraph) -> int:
        """Return a strictly increasing step index that never reuses deleted step numbers."""
        max_existing = max((n.step_index for n in session.nodes), default=0)
        next_idx = max(session.next_step_index, max_existing + 1)
        session.next_step_index = next_idx + 1
        return next_idx

    def save_uploaded_reference(
        self,
        session_id: Optional[str],
        filename: str,
        content_type: str,
        raw_bytes: bytes,
    ) -> tuple[GenerationNode, SessionGraph]:
        settings = get_settings()
        if len(raw_bytes) > settings.max_upload_bytes:
            raise ValueError("Uploaded image exceeds maximum size of 10 MB.")
        mime = content_type.lower().strip()
        if mime not in ALLOWED_UPLOAD_MIMES:
            raise ValueError("Unsupported image format. Please upload PNG, JPEG, or WEBP.")

        session = self.get_or_create_session(session_id)
        node_id = f"node_{uuid.uuid4().hex[:10]}"
        ext = ALLOWED_UPLOAD_MIMES[mime]
        saved_name = f"{node_id}{ext}"
        (settings.assets_dir / saved_name).write_bytes(raw_bytes)
        local_url = f"/assets/{saved_name}"

        step_index = self.allocate_step_index(session)
        node = GenerationNode(
            id=node_id,
            session_id=session.id,
            parent_node_id=None,
            step_index=step_index,
            label=f"Step {step_index} • Reference Upload",
            operation="upload",
            status="completed",
            model_id="reference-upload",
            model_name="Uploaded Reference",
            provider="Local File",
            cost_tier="budget",
            estimated_cost_eur=0.0,
            prompt=f"Uploaded reference image: {filename}",
            aspect_ratio="1:1",
            effective_aspect_ratio="1:1",
            image_url=local_url,
            remote_image_url=local_url,
            created_at=utc_now_iso(),
            position=self.compute_next_position(session, None),
        )
        session.nodes.append(node)
        session.selected_node_id = node.id
        self.save_session(session)
        return node, session


session_storage = SessionStorageService()
