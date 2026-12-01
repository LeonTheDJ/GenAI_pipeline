---
name: fal-cost-monitor
description: Monitor, audit, and analyze cumulative fal.ai API spend against the 30.00 EUR project budget using the persistent cost ledger and session history. Activate whenever the user asks how much budget has been spent, requests a cost breakdown by model or tier, or wants cost-optimization guidance.
---

# fal.ai Cost & Budget Monitor Skill

This skill provides deterministic cost tracking and spend analysis for the GenAI Creative Studio prototype so the team stays well within the **30.00 EUR** API budget.

---

## 1. How Spend Is Tracked

1. **Persistent Append-Only Ledger (`backend/data/cost_ledger.jsonl`):**
   - Every completed cloud image generation appends a `CostLedgerEntry` record (`timestamp`, `session_id`, `node_id`, `model_id`, `model_name`, `cost_tier`, `estimated_cost_eur`, `duration_ms`, `aspect_ratio`).
   - Deleting a node or a session in the UI **never erases** historical spend from `cost_ledger.jsonl`.
   - On startup or query, `CostTrackerService` automatically backfills any completed paid nodes found in `backend/data/sessions/*.json` that are not yet recorded in the ledger.
2. **Zero-Cost Local Operations (`0.0000 EUR`):**
   - `Load Image`, `Text Prompt`, `Color Correct`, `Transform`, `Blend Images` (client-side HTML5 Canvas), and `Remove Background` (local Python `rembg`) never call external APIs and always cost `0.0000 EUR`.
3. **Live API & UI Surface:**
   - Backend endpoint: `GET /api/budget`
   - Frontend UI: Click the **Coins / Budget pill** in the top `#01605B` header bar to inspect used EUR, remaining EUR, and per-model breakdown in real time.

---

## 2. Running the CLI Spend Analyzer

Run the analysis script from the workspace root using the backend virtual environment:

```powershell
backend\.venv\Scripts\python.exe .agents\skills\fal-cost-monitor\scripts\analyze_spend.py
```

Optional flags:
- `--budget 30.0` — Custom budget cap in EUR (default: `30.0`).
- `--json` — Emit machine-readable JSON summary.

---

## 3. Budget Guardrails & Model Cost Tiers

| Tier | Models | Estimated Cost / Run | Recommended Usage |
| :--- | :--- | :--- | :--- |
| **Budget Test** | `sana`, `fast-lightning-sdxl`, `fast-lightning-img2img`, `flux-schnell` | `0.0010 € – 0.0030 €` | Prompt exploration, layout testing, rapid variations (~10,000+ runs per 30 €). |
| **Studio Pro** | `flux-dev-img2img`, `flux-kontext`, `recraft-v3`, `imagen-4` | `0.0300 € – 0.0400 €` | Final hero renders, typography posters, precision scene edits (~750 runs per 30 €). |
| **Blocked** | Video generation models | Blocked (`403`) | Strictly blocked by `model_registry` allowlist to protect budget. |
