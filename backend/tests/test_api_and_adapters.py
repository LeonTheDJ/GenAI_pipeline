import base64
from pathlib import Path
from typing import Any
import pytest
from fastapi.testclient import TestClient
from app.core import config as config_module
from app.main import create_app


TINY_PNG_BYTES = base64.b64decode(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII="
)
TINY_PNG_DATA_URI = (
    "data:image/png;base64,"
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII="
)


@pytest.fixture()
def test_client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setattr(config_module, "BACKEND_DIR", tmp_path)
    config_module.get_settings.cache_clear()
    settings = config_module.get_settings()
    settings.fal_key = "env_default_fal_key_1234"
    app = create_app()
    with TestClient(app) as client:
        yield client
    config_module.get_settings.cache_clear()


def test_models_catalog_includes_budget_and_studio_tiers(test_client: TestClient):
    resp = test_client.get("/api/models")
    assert resp.status_code == 200
    models = resp.json()
    assert len(models) == 8

    ids = {m["id"] for m in models}
    assert {
        "sana",
        "fast-lightning-sdxl",
        "fast-lightning-img2img",
        "flux-schnell",
        "flux-kontext",
        "flux-dev-img2img",
        "recraft-v3",
        "imagen-4",
    } == ids

    budget_models = [m for m in models if m["cost_tier"] == "budget"]
    studio_models = [m for m in models if m["cost_tier"] == "studio"]
    assert len(budget_models) == 4
    assert len(studio_models) == 4


def test_video_endpoint_blocked_by_allowlist(test_client: TestClient):
    resp = test_client.post(
        "/api/generate",
        json={
            "model_id": "kling-video-v1",
            "operation": "generate",
            "prompt": "Attempt video call",
            "aspect_ratio": "16:9",
        },
    )
    assert resp.status_code == 403
    assert "image-only budget guardrail" in resp.json()["detail"]


def test_swappable_api_key_precedence_and_parameter_normalization(
    test_client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
):
    captured_calls: list[dict[str, Any]] = []

    async def fake_subscribe(
        self: Any,
        application: str,
        arguments: dict[str, Any],
        **kwargs: Any,
    ) -> dict[str, Any]:
        captured_calls.append(
            {"key": self.key, "endpoint": application, "arguments": arguments}
        )
        return {
            "images": [{"url": TINY_PNG_DATA_URI, "width": 1024, "height": 1280}],
            "seed": 424242,
        }

    monkeypatch.setattr("fal_client.AsyncClient.subscribe", fake_subscribe)

    # 1. Default .env key used when X-Fal-Key is omitted (NVIDIA Sana with 4:5 custom size)
    r1 = test_client.post(
        "/api/generate",
        json={
            "model_id": "sana",
            "operation": "generate",
            "prompt": "Fresh summer berries in ceramic bowl",
            "aspect_ratio": "4:5",
            "parameters": {"num_inference_steps": 16, "guidance_scale": 5.5},
        },
    )
    assert r1.status_code == 200
    assert captured_calls[-1]["key"] == "env_default_fal_key_1234"
    assert captured_calls[-1]["endpoint"] == "fal-ai/sana"
    assert captured_calls[-1]["arguments"]["image_size"] == {"width": 1024, "height": 1280}

    # 2. Custom X-Fal-Key header overrides .env key & Imagen 4 maps 4:5 -> 3:4 gracefully
    r2 = test_client.post(
        "/api/generate",
        headers={"X-Fal-Key": "custom_ui_override_key_9999"},
        json={
            "model_id": "imagen-4",
            "operation": "generate",
            "prompt": "Studio portrait of sparkling water bottle",
            "aspect_ratio": "4:5",
        },
    )
    assert r2.status_code == 200
    data2 = r2.json()
    assert captured_calls[-1]["key"] == "custom_ui_override_key_9999"
    assert captured_calls[-1]["endpoint"] == "fal-ai/imagen4/preview"
    assert captured_calls[-1]["arguments"]["aspect_ratio"] == "3:4"
    assert data2["node"]["effective_aspect_ratio"] == "3:4"
    assert "Mapped 4:5" in (data2["node"]["aspect_ratio_note"] or "")


def test_iterative_upload_to_img2img_and_draft_node_execution(
    test_client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
):
    captured_arguments: list[dict[str, Any]] = []

    async def fake_subscribe(
        self: Any,
        application: str,
        arguments: dict[str, Any],
        **kwargs: Any,
    ) -> dict[str, Any]:
        captured_arguments.append({"endpoint": application, "arguments": arguments})
        return {
            "images": [{"url": TINY_PNG_DATA_URI, "width": 1024, "height": 1024}],
            "seed": 101010,
        }

    monkeypatch.setattr("fal_client.AsyncClient.subscribe", fake_subscribe)

    # Step 1: Upload local reference image
    up_resp = test_client.post(
        "/api/uploads",
        files={"file": ("product.png", TINY_PNG_BYTES, "image/png")},
    )
    assert up_resp.status_code == 201
    upload_node = up_resp.json()["node"]
    session_id = up_resp.json()["session"]["id"]
    assert upload_node["operation"] == "upload"
    assert upload_node["image_url"].startswith("/assets/")

    # Step 2: Create a child draft node in Node Canvas branching from upload_node
    draft_resp = test_client.post(
        f"/api/sessions/{session_id}/nodes",
        json={
            "parent_node_id": upload_node["id"],
            "model_id": "fast-lightning-img2img",
            "operation": "variation",
            "prompt": "Place product on dark slate marble with morning rim light",
            "aspect_ratio": "1:1",
            "parameters": {"strength": 0.7, "num_inference_steps": 5},
        },
    )
    assert draft_resp.status_code == 201
    draft_node = draft_resp.json()["node"]
    assert draft_node["status"] == "draft"
    assert len(draft_resp.json()["session"]["edges"]) == 1

    # Step 3: Execute the draft node via /api/generate
    gen_resp = test_client.post(
        "/api/generate",
        json={
            "session_id": session_id,
            "node_id": draft_node["id"],
            "parent_node_id": upload_node["id"],
            "model_id": "fast-lightning-img2img",
            "operation": "variation",
            "prompt": "Place product on dark slate marble with morning rim light",
            "aspect_ratio": "1:1",
            "parameters": {"strength": 0.7, "num_inference_steps": 5},
        },
    )
    assert gen_resp.status_code == 200
    completed_node = gen_resp.json()["node"]
    assert completed_node["id"] == draft_node["id"]
    assert completed_node["status"] == "completed"
    # Local /assets/ image was converted to inline base64 data URI for fal.ai cloud compatibility
    assert captured_arguments[-1]["arguments"]["image_url"].startswith("data:image/png;base64,")
    # Lightning steps=5 snapped cleanly to valid step count "4"
    assert captured_arguments[-1]["arguments"]["num_inference_steps"] == "4"


def test_copilot_extension_seam_is_disabled_in_v1(test_client: TestClient):
    cfg = test_client.get("/api/config").json()
    assert cfg["copilot_enabled"] is False

    resp = test_client.post(
        "/api/copilot/enhance",
        json={"brief": "Organic oat milk launch", "target_model_id": "flux-schnell"},
    )
    assert resp.status_code == 501
