import argparse
import json
import sys
from pathlib import Path


def main() -> None:
    parser = argparse.ArgumentParser(description="Analyze cumulative fal.ai API spend.")
    parser.add_argument("--budget", type=float, default=30.0, help="Total budget cap in EUR")
    parser.add_argument("--json", action="store_true", help="Output raw JSON summary")
    args = parser.parse_args()

    repo_root = Path(__file__).resolve().parents[4]
    backend_dir = repo_root / "backend"
    sys.path.insert(0, str(backend_dir))

    from app.services.cost_tracker import cost_tracker # type: ignore[import-not-found]

    summary = cost_tracker.get_summary(budget_cap_eur=args.budget)

    if args.json:
        print(summary.model_dump_json(indent=2))
        return

    pct = (summary.total_spend_eur / summary.budget_cap_eur * 100.0) if summary.budget_cap_eur else 0.0
    print("=" * 62)
    print("  GENAI CREATIVE STUDIO - API SPEND & BUDGET REPORT")
    print("=" * 62)
    print(f"  Budget Cap       : {summary.budget_cap_eur:8.4f} EUR")
    print(f"  Total Spent      : {summary.total_spend_eur:8.4f} EUR ({pct:.2f}%)")
    print(f"  Remaining Budget : {summary.remaining_budget_eur:8.4f} EUR")
    print(f"  Paid Generations : {summary.total_generations}")
    print("-" * 62)

    if summary.by_model:
        print("  SPEND BY MODEL:")
        for model_id, info in sorted(
            summary.by_model.items(), key=lambda kv: kv[1]["total_cost_eur"], reverse=True
        ):
            print(
                f"    - {info['name']:<26} ({model_id:<22}): "
                f"{info['count']:>3}x  |  {info['total_cost_eur']:7.4f} EUR  [{info['cost_tier']}]"
            )
    else:
        print("  No paid cloud generations recorded yet.")

    print("-" * 62)
    print("  Note: Local tools (Remove Bg, Color, Transform, Blend) = 0.0000 EUR")
    print("=" * 62)


if __name__ == "__main__":
    main()
