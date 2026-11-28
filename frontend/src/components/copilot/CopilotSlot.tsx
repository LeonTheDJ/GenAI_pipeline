import { Sparkles } from 'lucide-react';
import { useStudioStore } from '../../store/useStudioStore';

export function CopilotSlot() {
  const copilotEnabled = useStudioStore((s) => s.keyStatus?.copilot_enabled ?? false);

  return (
    <div
      className="flex items-center justify-between rounded-btn border border-brand-petrol/20 bg-brand-mintSoft px-3 py-2 text-xs text-brand-ink"
      title="Extension seam ready: connect CopilotServiceProtocol on the backend in Phase 2 without UI refactoring."
    >
      <span className="flex items-center gap-1.5 font-medium">
        <Sparkles className="h-3.5 w-3.5 text-brand-petrol" />
        AI Brief Copilot
      </span>
      <span className="rounded bg-brand-mint px-1.5 py-0.5 text-[11px] font-semibold text-brand-petrol">
        {copilotEnabled ? 'Active' : 'Coming Soon • 0 Token Cost'}
      </span>
    </div>
  );
}
