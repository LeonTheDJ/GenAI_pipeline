import { useState } from 'react';
import { Coins } from 'lucide-react';
import { useStudioStore } from '../../store/useStudioStore';

export function BudgetMonitorPopover() {
  const budget = useStudioStore((s) => s.budget);
  const refreshBudget = useStudioStore((s) => s.refreshBudget);
  const [open, setOpen] = useState(false);

  const spendLabel = budget
    ? `${budget.total_spend_eur.toFixed(3)}€ / ${budget.budget_cap_eur.toFixed(0)}€`
    : '0.00€ / 30€';

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => {
          void refreshBudget();
          setOpen((prev) => !prev);
        }}
        title="Inspect fal.ai API spend & remaining budget"
        className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/15 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-white/25"
      >
        <Coins className="h-3.5 w-3.5 text-brand-mint" />
        <span>{spendLabel}</span>
      </button>

      {open && budget ? (
        <div className="absolute right-0 top-11 z-50 w-80 rounded-card border border-brand-border bg-white p-4 text-xs text-brand-ink shadow-xl">
          <div className="flex items-center justify-between border-b border-brand-border pb-2">
            <span className="font-bold text-brand-ink">API Spend & Budget Monitor</span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-brand-muted hover:text-brand-ink"
            >
              ✕
            </button>
          </div>

          <div className="mt-3 space-y-2">
            <div className="flex justify-between text-[11px]">
              <span className="text-brand-muted">Used (Persistent Ledger)</span>
              <span className="font-bold text-brand-petrol">
                {budget.total_spend_eur.toFixed(4)} € ({budget.total_generations} runs)
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-brand-canvas">
              <div
                className="h-full bg-brand-petrol"
                style={{
                  width: `${Math.min(
                    100,
                    Math.max(1, (budget.total_spend_eur / budget.budget_cap_eur) * 100),
                  )}%`,
                }}
              />
            </div>
            <div className="flex justify-between text-[11px]">
              <span className="text-brand-muted">
                Remaining of {budget.budget_cap_eur.toFixed(2)} €
              </span>
              <span className="font-bold text-brand-ink">
                {budget.remaining_budget_eur.toFixed(4)} €
              </span>
            </div>
          </div>

          {Object.keys(budget.by_model).length > 0 ? (
            <div className="mt-3 space-y-1.5 border-t border-brand-border pt-2.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-brand-muted">
                Breakdown by Model
              </div>
              {Object.entries(budget.by_model).map(([modelId, info]) => (
                <div key={modelId} className="flex items-center justify-between text-[11px]">
                  <span className="truncate pr-2 font-medium">
                    {info.name} <span className="text-brand-subtle">({info.count}×)</span>
                  </span>
                  <span className="shrink-0 font-mono font-bold text-brand-petrol">
                    {info.total_cost_eur.toFixed(4)} €
                  </span>
                </div>
              ))}
            </div>
          ) : null}

          <p className="mt-3 rounded bg-brand-mintSoft px-2.5 py-1.5 text-[10px] text-brand-petrol">
            Client tools (Color Correct, Blur, Text Overlay, Transform, Blend) run locally at
            0.0000 €.
          </p>
        </div>
      ) : null}
    </div>
  );
}
