import json
from pathlib import Path
from typing import Any, Optional
from pydantic import BaseModel
from app.core.config import get_settings


class CostLedgerEntry(BaseModel):
    timestamp: str
    session_id: str
    node_id: str
    model_id: str
    model_name: str
    cost_tier: str
    estimated_cost_eur: float
    duration_ms: Optional[int] = None
    aspect_ratio: Optional[str] = None


class BudgetSummary(BaseModel):
    budget_cap_eur: float
    total_spend_eur: float
    remaining_budget_eur: float
    total_generations: int
    by_model: dict[str, dict[str, Any]]
    by_tier: dict[str, float]
    recent_entries: list[CostLedgerEntry]


class CostTrackerService:
    def _ledger_file(self) -> Path:
        settings = get_settings()
        return settings.data_dir / "cost_ledger.jsonl"

    def record_generation(
        self,
        timestamp: str,
        session_id: str,
        node_id: str,
        model_id: str,
        model_name: str,
        cost_tier: str,
        estimated_cost_eur: float,
        duration_ms: Optional[int] = None,
        aspect_ratio: Optional[str] = None,
    ) -> None:
        if estimated_cost_eur <= 0.0:
            return

        entry = CostLedgerEntry(
            timestamp=timestamp,
            session_id=session_id,
            node_id=node_id,
            model_id=model_id,
            model_name=model_name,
            cost_tier=cost_tier,
            estimated_cost_eur=estimated_cost_eur,
            duration_ms=duration_ms,
            aspect_ratio=aspect_ratio,
        )
        ledger_path = self._ledger_file()
        with ledger_path.open("a", encoding="utf-8") as f:
            f.write(entry.model_dump_json() + "\n")

    def _ensure_backfilled(self) -> None:
        ledger_path = self._ledger_file()
        existing_node_ids = set()
        if ledger_path.exists():
            for line in ledger_path.read_text(encoding="utf-8", errors="ignore").splitlines():
                if not line.strip():
                    continue
                try:
                    data = json.loads(line)
                    existing_node_ids.add(data.get("node_id"))
                except Exception:
                    continue

        sessions_dir = get_settings().sessions_dir
        if not sessions_dir.exists():
            return

        for path in sessions_dir.glob("*.json"):
            try:
                raw = json.loads(path.read_text(encoding="utf-8"))
                session_id = raw.get("id", "unknown")
                for node in raw.get("nodes", []):
                    nid = node.get("id")
                    cost = float(node.get("estimated_cost_eur", 0.0))
                    status = node.get("status")
                    if status == "completed" and cost > 0.0 and nid not in existing_node_ids:
                        self.record_generation(
                            timestamp=node.get("created_at", ""),
                            session_id=session_id,
                            node_id=nid,
                            model_id=node.get("model_id", "unknown"),
                            model_name=node.get("model_name", "Unknown Model"),
                            cost_tier=node.get("cost_tier", "budget"),
                            estimated_cost_eur=cost,
                            duration_ms=node.get("duration_ms"),
                            aspect_ratio=node.get("aspect_ratio"),
                        )
                        existing_node_ids.add(nid)
            except Exception:
                continue

    def get_summary(self, budget_cap_eur: float = 30.00) -> BudgetSummary:
        self._ensure_backfilled()
        ledger_path = self._ledger_file()
        entries: list[CostLedgerEntry] = []

        if ledger_path.exists():
            for line in ledger_path.read_text(encoding="utf-8", errors="ignore").splitlines():
                if not line.strip():
                    continue
                try:
                    entries.append(CostLedgerEntry.model_validate_json(line))
                except Exception:
                    continue

        total_spend = sum(e.estimated_cost_eur for e in entries)
        remaining = max(0.0, budget_cap_eur - total_spend)

        by_model: dict[str, dict[str, Any]] = {}
        by_tier: dict[str, float] = {}

        for e in entries:
            m_info = by_model.setdefault(
                e.model_id,
                {"name": e.model_name, "count": 0, "total_cost_eur": 0.0, "cost_tier": e.cost_tier},
            )
            m_info["count"] += 1
            m_info["total_cost_eur"] = round(m_info["total_cost_eur"] + e.estimated_cost_eur, 4)

            by_tier[e.cost_tier] = round(by_tier.get(e.cost_tier, 0.0) + e.estimated_cost_eur, 4)

        return BudgetSummary(
            budget_cap_eur=budget_cap_eur,
            total_spend_eur=round(total_spend, 4),
            remaining_budget_eur=round(remaining, 4),
            total_generations=len(entries),
            by_model=by_model,
            by_tier=by_tier,
            recent_entries=list(reversed(entries[-15:])),
        )


cost_tracker = CostTrackerService()
