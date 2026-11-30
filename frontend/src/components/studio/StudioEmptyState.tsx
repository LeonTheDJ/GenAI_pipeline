import { ImagePlus, Sparkles } from 'lucide-react';
import { useStudioStore } from '../../store/useStudioStore';

const STARTER_BRIEFS: readonly string[] = [
  'Fresh organic strawberries splashing into creamy yogurt, bright morning kitchen light, commercial food photography',
  'Minimalist glass sparkling water bottle on wet slate stone with fresh mint leaves and crisp sunlight shadows',
  'Bold modern seasonal harvest poster with clean headline "FRESH HARVEST", editorial flat illustration style',
];

export interface StudioEmptyStateProps {
  onTriggerUpload: () => void;
}

export function StudioEmptyState({ onTriggerUpload }: StudioEmptyStateProps) {
  const updateComposer = useStudioStore((s) => s.updateComposer);

  return (
    <div className="m-auto max-w-xl rounded-card border border-brand-border bg-white p-8 shadow-sm">
      <div className="inline-flex items-center gap-1.5 rounded bg-brand-mint px-2.5 py-1 text-xs font-bold text-brand-petrol">
        <Sparkles className="h-3.5 w-3.5" />
        Creative Marketing Workflow
      </div>
      <h2 className="mt-3 text-xl font-bold text-brand-ink">Start Your Visual Campaign Concept</h2>
      <p className="mt-1.5 text-sm text-brand-muted">
        Enter a prompt on the left, try one of the starter campaign briefs below, or upload a
        product reference photo to iterate across multiple AI models.
      </p>

      <div className="mt-5 space-y-2">
        <span className="text-xs font-bold uppercase tracking-wide text-brand-muted">
          Quick-Start Campaign Prompts:
        </span>
        {STARTER_BRIEFS.map((sample) => (
          <button
            key={sample}
            type="button"
            onClick={() => updateComposer({ prompt: sample })}
            className="block w-full rounded-btn border border-brand-border bg-brand-canvas/60 p-3 text-left text-xs text-brand-ink transition hover:border-brand-petrol hover:bg-brand-mintSoft"
          >
            “{sample}”
          </button>
        ))}
      </div>

      <div className="mt-5 flex items-center gap-3 border-t border-brand-border pt-4">
        <button
          type="button"
          onClick={onTriggerUpload}
          className="inline-flex items-center gap-2 rounded-btn border border-brand-border bg-white px-4 py-2 text-xs font-bold text-brand-ink hover:bg-brand-canvas"
        >
          <ImagePlus className="h-4 w-4 text-brand-petrol" />
          <span>Upload Reference Photo Instead</span>
        </button>
      </div>
    </div>
  );
}
