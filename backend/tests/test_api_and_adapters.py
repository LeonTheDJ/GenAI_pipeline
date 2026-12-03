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
    assert len(models) == 9

    ids = {m["id"] for m in models}
    assert {
        "sana",
        "fast-lightning-sdxl",
        "flux-schnell",
        "flux-2-turbo-edit",
        "flux-2-pro-edit",
        "nano-banana-pro-edit",
        "recraft-v3",
        "imagen-4",
        "nano-banana-pro",
    } == ids

    budget_models = [m for m in models if m["cost_tier"] == "budget"]
    studio_models = [m for m in models if m["cost_tier"] == "studio"]
    assert len(budget_models) == 4
    assert len(studio_models) == 5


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
            "model_id": "flux-2-turbo-edit",
            "operation": "variation",
            "prompt": "Place product on dark slate marble with morning rim light",
            "aspect_ratio": "1:1",
            "parameters": {"seed": 42},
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
            "model_id": "flux-2-turbo-edit",
            "operation": "variation",
            "prompt": "Place product on dark slate marble with morning rim light",
            "aspect_ratio": "1:1",
            "parameters": {"seed": 42},
        },
    )
    assert gen_resp.status_code == 200
    completed_node = gen_resp.json()["node"]
    assert completed_node["id"] == draft_node["id"]
    assert completed_node["status"] == "completed"
    # Local /assets/ image was converted to inline base64 data URI for fal.ai cloud compatibility
    assert captured_arguments[-1]["arguments"]["image_urls"][0].startswith("data:image/png;base64,")
    assert captured_arguments[-1]["arguments"]["seed"] == 42


def test_single_input_replacement_and_two_input_blend_rules(test_client: TestClient):
    session = test_client.post("/api/sessions", json={"name": "Wiring Rules Test"}).json()
    sid = session["id"]

    src_a = test_client.post(f"/api/sessions/{sid}/nodes", json={"operation": "generate", "prompt": "Prompt A"}).json()["node"]
    src_b = test_client.post(f"/api/sessions/{sid}/nodes", json={"operation": "generate", "prompt": "Prompt B"}).json()["node"]
    src_c = test_client.post(f"/api/sessions/{sid}/nodes", json={"operation": "generate", "prompt": "Prompt C"}).json()["node"]
    color_node = test_client.post(f"/api/sessions/{sid}/nodes", json={"operation": "color_correct"}).json()["node"]
    blend_node = test_client.post(f"/api/sessions/{sid}/nodes", json={"operation": "blend"}).json()["node"]

    # 1. Single-input node: connecting src_b replaces src_a automatically
    g1 = test_client.post(
        f"/api/sessions/{sid}/edges",
        json={"source": src_a["id"], "target": color_node["id"], "target_handle": "input"},
    ).json()
    assert len([e for e in g1["edges"] if e["target"] == color_node["id"]]) == 1

    g2 = test_client.post(
        f"/api/sessions/{sid}/edges",
        json={"source": src_b["id"], "target": color_node["id"], "target_handle": "input"},
    ).json()
    color_edges = [e for e in g2["edges"] if e["target"] == color_node["id"]]
    assert len(color_edges) == 1
    assert color_edges[0]["source"] == src_b["id"]

    # 2. Blend node: allows 2 singular inputs (image_1 and image_2) and replaces occupied slot
    test_client.post(
        f"/api/sessions/{sid}/edges",
        json={"source": src_a["id"], "target": blend_node["id"], "target_handle": "image_1"},
    )
    g_blend = test_client.post(
        f"/api/sessions/{sid}/edges",
        json={"source": src_b["id"], "target": blend_node["id"], "target_handle": "image_2"},
    ).json()
    blend_edges = [e for e in g_blend["edges"] if e["target"] == blend_node["id"]]
    assert len(blend_edges) == 2

    # Dropping src_c onto image_2 replaces src_b while preserving src_a on image_1
    g_blend2 = test_client.post(
        f"/api/sessions/{sid}/edges",
        json={"source": src_c["id"], "target": blend_node["id"], "target_handle": "image_2"},
    ).json()
    blend_edges2 = {e["target_handle"]: e for e in g_blend2["edges"] if e["target"] == blend_node["id"]}
    assert len(blend_edges2) == 2
    assert blend_edges2["image_1"]["source"] == src_a["id"]
    assert blend_edges2["image_2"]["source"] == src_c["id"]

    # 3. Deleting an edge (Delete/Backspace wire action) removes only that wire
    edge_to_delete = blend_edges2["image_2"]["id"]
    g_after_del = test_client.delete(f"/api/sessions/{sid}/edges/{edge_to_delete}").json()
    remaining_blend = [e for e in g_after_del["edges"] if e["target"] == blend_node["id"]]
    assert len(remaining_blend) == 1
    assert remaining_blend[0]["target_handle"] == "image_1"


def test_budget_ledger_and_stuck_running_node_recovery(
    test_client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
):
    async def fake_subscribe(
        self: Any,
        application: str,
        arguments: dict[str, Any],
        **kwargs: Any,
    ) -> dict[str, Any]:
        return {
            "images": [{"url": TINY_PNG_DATA_URI, "width": 512, "height": 512}],
            "seed": 777,
        }

    monkeypatch.setattr("fal_client.AsyncClient.subscribe", fake_subscribe)

    gen = test_client.post(
        "/api/generate",
        json={
            "model_id": "sana",
            "operation": "generate",
            "prompt": "Budget ledger verification",
            "aspect_ratio": "1:1",
        },
    ).json()
    sid = gen["session"]["id"]

    # Verify persistent budget summary records the 0.001 EUR spend even after session deletion
    test_client.delete(f"/api/sessions/{sid}")
    budget = test_client.get("/api/budget").json()
    assert budget["total_generations"] == 1
    assert budget["total_spend_eur"] == pytest.approx(0.001)
    assert budget["remaining_budget_eur"] == pytest.approx(29.999)

    # Verify stuck 'running' node auto-recovery on session load
    s2 = test_client.post("/api/sessions", json={"name": "Recovery Test"}).json()
    sid2 = s2["id"]
    n_draft = test_client.post(
        f"/api/sessions/{sid2}/nodes",
        json={"operation": "remove_bg"},
    ).json()["node"]

    # Simulate crashed server leaving status='running' on disk
    import json
    session_file = config_module.get_settings().sessions_dir / f"{sid2}.json"
    raw = json.loads(session_file.read_text(encoding="utf-8"))
    raw["nodes"][0]["status"] = "running"
    session_file.write_text(json.dumps(raw), encoding="utf-8")

    recovered = test_client.get(f"/api/sessions/{sid2}").json()
    assert recovered["nodes"][0]["id"] == n_draft["id"]
    assert recovered["nodes"][0]["status"] == "error"
    assert "interrupted" in (recovered["nodes"][0]["error_message"] or "").lower()


def test_birefnet_remove_background_and_cost_tracking(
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
        captured_calls.append({"endpoint": application, "arguments": arguments})
        return {"image": {"url": TINY_PNG_DATA_URI, "width": 1, "height": 1}}

    monkeypatch.setattr("fal_client.AsyncClient.subscribe", fake_subscribe)

    up_resp = test_client.post(
        "/api/uploads",
        files={"file": ("subject.png", TINY_PNG_BYTES, "image/png")},
    ).json()
    sid = up_resp["session"]["id"]
    src_id = up_resp["node"]["id"]

    rembg_resp = test_client.post(
        "/api/tools/remove-background",
        json={"session_id": sid, "source_node_id": src_id},
    )
    assert rembg_resp.status_code == 200
    node = rembg_resp.json()["node"]
    assert node["status"] == "completed"
    assert node["model_id"] == "fal-ai/birefnet"
    assert node["image_url"].split("?")[0].endswith("_cutout.png")
    assert node["mask_url"].split("?")[0].endswith("_mask.png")
    assert captured_calls[-1]["endpoint"] == "fal-ai/birefnet"
    assert captured_calls[-1]["arguments"]["image_url"].startswith("data:image/png;base64,")

    # Advanced model override: BiRefNet v2 (0.002 EUR)
    rembg_v2 = test_client.post(
        "/api/tools/remove-background",
        json={
            "session_id": sid,
            "source_node_id": src_id,
            "model_id": "fal-ai/birefnet/v2",
        },
    )
    assert rembg_v2.status_code == 200
    assert rembg_v2.json()["node"]["model_id"] == "fal-ai/birefnet/v2"
    assert captured_calls[-1]["endpoint"] == "fal-ai/birefnet/v2"

    budget = test_client.get("/api/budget").json()
    assert budget["total_generations"] == 2
    assert budget["total_spend_eur"] == pytest.approx(0.003)


def test_rewire_completed_edit_node_uses_new_input_image(
    test_client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
):
    captured_images: list[str] = []

    async def fake_subscribe(
        self: Any,
        application: str,
        arguments: dict[str, Any],
        **kwargs: Any,
    ) -> dict[str, Any]:
        image_input = arguments.get("image_url") or arguments["image_urls"][0]
        captured_images.append(image_input)
        return {
            "images": [{"url": TINY_PNG_DATA_URI, "width": 1, "height": 1}],
            "seed": 111,
        }

    monkeypatch.setattr("fal_client.AsyncClient.subscribe", fake_subscribe)

    # Create two distinct uploaded images (1x1 PNG vs 2x1 PNG)
    import io
    from PIL import Image

    buf_b = io.BytesIO()
    Image.new("RGB", (2, 1), color=(255, 0, 0)).save(buf_b, format="PNG")
    bytes_b = buf_b.getvalue()

    up_a = test_client.post(
        "/api/uploads",
        files={"file": ("img_a.png", TINY_PNG_BYTES, "image/png")},
    ).json()
    sid = up_a["session"]["id"]
    node_a_id = up_a["node"]["id"]

    up_b = test_client.post(
        "/api/uploads",
        data={"session_id": sid},
        files={"file": ("img_b.png", bytes_b, "image/png")},
    ).json()
    node_b_id = up_b["node"]["id"]

    edit_draft = test_client.post(
        f"/api/sessions/{sid}/nodes",
        json={
            "parent_node_id": node_a_id,
            "model_id": "flux-2-pro-edit",
            "operation": "edit",
            "prompt": "Add warm studio rim light",
            "aspect_ratio": "1:1",
        },
    ).json()["node"]

    # First run uses Image A
    gen1 = test_client.post(
        "/api/generate",
        json={
            "session_id": sid,
            "node_id": edit_draft["id"],
            "parent_node_id": node_a_id,
            "model_id": "flux-2-pro-edit",
            "operation": "edit",
            "prompt": "Add warm studio rim light",
            "aspect_ratio": "1:1",
        },
    )
    assert gen1.status_code == 200
    first_input_uri = captured_images[-1]

    # Re-wire Image B into the completed edit node
    rewired_session = test_client.post(
        f"/api/sessions/{sid}/edges",
        json={"source": node_b_id, "target": edit_draft["id"], "target_handle": "input"},
    ).json()
    rewired_edit = next(n for n in rewired_session["nodes"] if n["id"] == edit_draft["id"])
    assert rewired_edit["parent_node_id"] == node_b_id
    assert rewired_edit["status"] == "draft"

    # Second run (even if client passed stale parent_node_id=node_a_id) must use wired Image B
    gen2 = test_client.post(
        "/api/generate",
        json={
            "session_id": sid,
            "node_id": edit_draft["id"],
            "parent_node_id": node_a_id,
            "model_id": "flux-2-pro-edit",
            "operation": "edit",
            "prompt": "Add warm studio rim light",
            "aspect_ratio": "1:1",
        },
    )
    assert gen2.status_code == 200
    second_input_uri = captured_images[-1]
    assert second_input_uri != first_input_uri
    assert gen2.json()["node"]["parent_node_id"] == node_b_id


def test_multi_handle_per_dot_wiring_for_blur_and_add_text_styled(test_client: TestClient):
    session = test_client.post("/api/sessions", json={"name": "Per-Dot Wiring Test"}).json()
    sid = session["id"]

    img_a = test_client.post(
        "/api/uploads",
        files={"file": ("a.png", TINY_PNG_BYTES, "image/png")},
    ).json()["node"]
    mask_1 = test_client.post(
        "/api/uploads",
        data={"session_id": sid},
        files={"file": ("m1.png", TINY_PNG_BYTES, "image/png")},
    ).json()["node"]
    mask_2 = test_client.post(
        "/api/uploads",
        data={"session_id": sid},
        files={"file": ("m2.png", TINY_PNG_BYTES, "image/png")},
    ).json()["node"]
    text_src = test_client.post(
        f"/api/sessions/{sid}/nodes",
        json={"operation": "text", "prompt": "SUMMER DROP"},
    ).json()["node"]

    blur_node = test_client.post(
        f"/api/sessions/{sid}/nodes",
        json={"operation": "blur", "tool_params": {"radius": 10, "invertMask": False}},
    ).json()["node"]
    text_overlay_node = test_client.post(
        f"/api/sessions/{sid}/nodes",
        json={"operation": "add_text_styled"},
    ).json()["node"]

    # Blur accepts 1 wire on 'image' and 1 wire on 'mask'; replacing 'mask' keeps 'image'
    test_client.post(
        f"/api/sessions/{sid}/edges",
        json={"source": img_a["id"], "target": blur_node["id"], "target_handle": "image"},
    )
    test_client.post(
        f"/api/sessions/{sid}/edges",
        json={"source": mask_1["id"], "target": blur_node["id"], "target_handle": "mask"},
    )
    g_blur = test_client.post(
        f"/api/sessions/{sid}/edges",
        json={"source": mask_2["id"], "target": blur_node["id"], "target_handle": "mask"},
    ).json()
    blur_edges = {e["target_handle"]: e for e in g_blur["edges"] if e["target"] == blur_node["id"]}
    assert len(blur_edges) == 2
    assert blur_edges["image"]["source"] == img_a["id"]
    assert blur_edges["mask"]["source"] == mask_2["id"]
    blur_updated = next(n for n in g_blur["nodes"] if n["id"] == blur_node["id"])
    assert blur_updated["parent_node_id"] == img_a["id"]

    # Add Text Styled accepts 'image' + 'text' without text overwriting parent_node_id
    test_client.post(
        f"/api/sessions/{sid}/edges",
        json={"source": img_a["id"], "target": text_overlay_node["id"], "target_handle": "image"},
    )
    g_txt = test_client.post(
        f"/api/sessions/{sid}/edges",
        json={"source": text_src["id"], "target": text_overlay_node["id"], "target_handle": "text"},
    ).json()
    txt_edges = {
        e["target_handle"]: e for e in g_txt["edges"] if e["target"] == text_overlay_node["id"]
    }
    assert len(txt_edges) == 2
    assert txt_edges["image"]["source"] == img_a["id"]
    assert txt_edges["text"]["source"] == text_src["id"]
    txt_updated = next(n for n in g_txt["nodes"] if n["id"] == text_overlay_node["id"])
    assert txt_updated["parent_node_id"] == img_a["id"]


def test_bidirectional_step_node_label_rename_persists(
    test_client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
):
    async def fake_subscribe(
        self: Any,
        application: str,
        arguments: dict[str, Any],
        **kwargs: Any,
    ) -> dict[str, Any]:
        return {
            "images": [{"url": TINY_PNG_DATA_URI, "width": 512, "height": 512}],
            "seed": 42,
        }

    monkeypatch.setattr("fal_client.AsyncClient.subscribe", fake_subscribe)

    session = test_client.post("/api/sessions", json={"name": "Rename Test"}).json()
    sid = session["id"]
    draft = test_client.post(
        f"/api/sessions/{sid}/nodes",
        json={"operation": "generate", "model_id": "sana", "prompt": "Fresh berries"},
    ).json()["node"]
    assert draft["label"] == "Step 1 • Base Generation"

    # Rename node via PATCH (used by both Studio Left Panel and Canvas inline input)
    patched = test_client.patch(
        f"/api/sessions/{sid}/nodes/{draft['id']}",
        json={"label": "Hero Campaign Key Visual", "operation": "generate"},
    ).json()["node"]
    assert patched["label"] == "Hero Campaign Key Visual"

    # Re-running the node preserves the custom name
    rerun = test_client.post(
        "/api/generate",
        json={
            "session_id": sid,
            "node_id": draft["id"],
            "model_id": "sana",
            "operation": "generate",
            "prompt": "Fresh berries v2",
            "aspect_ratio": "1:1",
        },
    ).json()["node"]
    assert rerun["label"] == "Hero Campaign Key Visual"


def test_dual_image_and_text_wiring_and_text_only_model_validation(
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
        captured_calls.append({"endpoint": application, "arguments": arguments})
        return {
            "images": [{"url": TINY_PNG_DATA_URI, "width": 512, "height": 512}],
            "seed": 99,
        }

    monkeypatch.setattr("fal_client.AsyncClient.subscribe", fake_subscribe)

    up = test_client.post(
        "/api/uploads",
        files={"file": ("ref.png", TINY_PNG_BYTES, "image/png")},
    ).json()
    sid = up["session"]["id"]
    img_id = up["node"]["id"]

    txt_1 = test_client.post(
        f"/api/sessions/{sid}/nodes",
        json={"operation": "text", "prompt": "Moody studio lighting"},
    ).json()["node"]
    txt_2 = test_client.post(
        f"/api/sessions/{sid}/nodes",
        json={"operation": "text", "prompt": "Warm golden hour rim light"},
    ).json()["node"]

    base_gen = test_client.post(
        f"/api/sessions/{sid}/nodes",
        json={"operation": "generate", "model_id": "flux-schnell", "prompt": ""},
    ).json()["node"]
    edit_node = test_client.post(
        f"/api/sessions/{sid}/nodes",
        json={"operation": "edit", "model_id": "flux-2-turbo-edit", "prompt": ""},
    ).json()["node"]

    # Connect image + text simultaneously on Base Generation
    test_client.post(
        f"/api/sessions/{sid}/edges",
        json={"source": img_id, "target": base_gen["id"], "target_handle": "image"},
    )
    g_base = test_client.post(
        f"/api/sessions/{sid}/edges",
        json={"source": txt_1["id"], "target": base_gen["id"], "target_handle": "text"},
    ).json()
    base_edges = {e["target_handle"]: e for e in g_base["edges"] if e["target"] == base_gen["id"]}
    assert len(base_edges) == 2
    assert base_edges["image"]["source"] == img_id
    assert base_edges["text"]["source"] == txt_1["id"]

    # Replacing text wire preserves image wire; updating text node propagates prompt
    g_base2 = test_client.post(
        f"/api/sessions/{sid}/edges",
        json={"source": txt_2["id"], "target": base_gen["id"], "target_handle": "text"},
    ).json()
    base_edges2 = {e["target_handle"]: e for e in g_base2["edges"] if e["target"] == base_gen["id"]}
    assert base_edges2["image"]["source"] == img_id
    assert base_edges2["text"]["source"] == txt_2["id"]
    base_updated = next(n for n in g_base2["nodes"] if n["id"] == base_gen["id"])
    assert base_updated["prompt"] == "Warm golden hour rim light"

    # Running Base Generation with text-only model while image is wired fails with 400
    bad_run = test_client.post(
        "/api/generate",
        json={
            "session_id": sid,
            "node_id": base_gen["id"],
            "model_id": "flux-schnell",
            "operation": "generate",
            "prompt": "Warm golden hour rim light",
            "aspect_ratio": "1:1",
        },
    )
    assert bad_run.status_code == 400
    assert "text-to-image only" in bad_run.json()["detail"]

    # Disconnecting the image wire clears parent_node_id while preserving text wire
    img_edge_id = base_edges2["image"]["id"]
    g_after_unwire = test_client.delete(f"/api/sessions/{sid}/edges/{img_edge_id}").json()
    base_after_unwire = next(n for n in g_after_unwire["nodes"] if n["id"] == base_gen["id"])
    assert base_after_unwire["parent_node_id"] is None
    assert base_after_unwire["source_image_url"] is None

    # Now Base Generation succeeds with text-only model
    ok_base = test_client.post(
        "/api/generate",
        json={
            "session_id": sid,
            "node_id": base_gen["id"],
            "model_id": "flux-schnell",
            "operation": "generate",
            "prompt": "Warm golden hour rim light",
            "aspect_ratio": "1:1",
        },
    )
    assert ok_base.status_code == 200
    assert "image_url" not in captured_calls[-1]["arguments"]

    # Instructional Edit node accepts both image + text wires and executes with all 3 Img2Img models
    test_client.post(
        f"/api/sessions/{sid}/edges",
        json={"source": img_id, "target": edit_node["id"], "target_handle": "image"},
    )
    test_client.post(
        f"/api/sessions/{sid}/edges",
        json={"source": txt_2["id"], "target": edit_node["id"], "target_handle": "text"},
    )
    # Updating txt_2 propagates live to edit_node
    test_client.patch(
        f"/api/sessions/{sid}/nodes/{txt_2['id']}",
        json={"prompt": "Restyle as a comic book illustration"},
    )
    sess_after_txt_patch = test_client.get(f"/api/sessions/{sid}").json()
    edit_after_patch = next(n for n in sess_after_txt_patch["nodes"] if n["id"] == edit_node["id"])
    assert edit_after_patch["prompt"] == "Restyle as a comic book illustration"

    for model_id in ("flux-2-turbo-edit", "flux-2-pro-edit", "nano-banana-pro-edit"):
        res = test_client.post(
            "/api/generate",
            json={
                "session_id": sid,
                "node_id": edit_node["id"],
                "model_id": model_id,
                "operation": "edit",
                "prompt": "stale prompt",
                "aspect_ratio": "4:5",
            },
        )
        assert res.status_code == 200
        assert res.json()["node"]["effective_aspect_ratio"] == "4:5"
        args = captured_calls[-1]["arguments"]
        assert args["prompt"] == "Restyle as a comic book illustration"
        image_input = args.get("image_url") or args["image_urls"][0]
        assert image_input.startswith("data:image/png;base64,")


def test_spa_static_serving_and_api_404_isolation(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
):
    dist_dir = tmp_path / "dist"
    static_dir = dist_dir / "static"
    static_dir.mkdir(parents=True)
    (dist_dir / "index.html").write_text("<html><body>SPA Root</body></html>", encoding="utf-8")
    (static_dir / "app.js").write_text("console.log('ok');", encoding="utf-8")

    monkeypatch.setattr(config_module, "BACKEND_DIR", tmp_path)
    monkeypatch.setenv("FRONTEND_DIST_DIR", str(dist_dir))
    config_module.get_settings.cache_clear()
    try:
        app = create_app()
        with TestClient(app) as client:
            assert client.get("/").status_code == 200
            assert "SPA Root" in client.get("/").text
            assert client.get("/some/client/route").status_code == 200
            assert "SPA Root" in client.get("/some/client/route").text
            assert client.get("/static/app.js").status_code == 200
            assert client.get("/api/nonexistent").status_code == 404
            assert client.get("/assets/missing.png").status_code == 404
    finally:
        config_module.get_settings.cache_clear()


def test_api_key_normalization_and_verify_format(test_client: TestClient):
    from app.core.security import normalize_fal_key

    assert normalize_fal_key('  FAL_KEY="my_id:my_secret"  ') == "my_id:my_secret"
    assert normalize_fal_key("Key my_id:my_secret") == "my_id:my_secret"
    assert normalize_fal_key("Bearer my_id:my_secret") == "my_id:my_secret"

    bad = test_client.post("/api/settings/verify-key", json={"api_key": "missing_colon_key"})
    assert bad.status_code == 400
    assert "key_id:key_secret" in bad.json()["detail"]

    good = test_client.post("/api/settings/verify-key", json={"api_key": 'FAL_KEY="abc123:secret789"'})
    assert good.status_code == 200
    body = good.json()
    assert body["configured"] is True
    assert body["source"] == "ui_override"
    assert body["masked_preview"] == "abc1••••t789"


def test_generate_enriches_fal_auth_error_with_key_hint(
    test_client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
):
    async def failing_subscribe(self: Any, application: str, arguments: dict[str, Any], **kwargs: Any) -> dict[str, Any]:
        raise RuntimeError('Cannot access application "fal-ai/nano-banana-pro". Authentication is required.')

    monkeypatch.setattr("fal_client.AsyncClient.subscribe", failing_subscribe)

    res = test_client.post(
        "/api/generate",
        headers={"X-Fal-Key": 'Key "bad_id:bad_secret"'},
        json={
            "model_id": "sana",
            "operation": "generate",
            "prompt": "Test prompt",
            "aspect_ratio": "1:1",
        },
    )
    assert res.status_code == 502
    detail = res.json()["detail"]
    assert "Authentication is required" in detail
    assert "key_id:key_secret" in detail
