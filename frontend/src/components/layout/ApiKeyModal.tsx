import { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, KeyRound, RotateCcw, ShieldCheck, X } from 'lucide-react';
import { studioApi } from '../../api/client';
import { useStudioStore } from '../../store/useStudioStore';

export function ApiKeyModal() {
  const isOpen = useStudioStore((s) => s.isApiKeyModalOpen);
  const setOpen = useStudioStore((s) => s.setApiKeyModalOpen);
  const keyStatus = useStudioStore((s) => s.keyStatus);
  const customApiKey = useStudioStore((s) => s.customApiKey);
  const saveCustomApiKey = useStudioStore((s) => s.saveCustomApiKey);

  const [draftKey, setDraftKey] = useState(customApiKey);
  const [verifying, setVerifying] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (isOpen) {
      setDraftKey(customApiKey);
      setFeedback(null);
    }
  }, [isOpen, customApiKey]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, setOpen]);

  if (!isOpen) return null;

  const handleVerify = async () => {
    setVerifying(true);
    setFeedback(null);
    try {
      const res = await studioApi.verifyKey(draftKey.trim());
      setFeedback({
        type: 'ok',
        text: `Key ready (${res.source === 'ui_override' ? 'Custom UI Key' : 'Server .env Key'}: ${res.masked_preview ?? ''})`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Key verification failed.',
      });
    } finally {
      setVerifying(false);
    }
  };

  const handleSave = async () => {
    await saveCustomApiKey(draftKey);
    setOpen(false);
  };

  const handleResetToEnv = async () => {
    setDraftKey('');
    await saveCustomApiKey('');
    setFeedback({ type: 'ok', text: 'Cleared UI override. Using server .env FAL_KEY fallback.' });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="api-key-modal-title"
    >
      <div className="w-full max-w-lg rounded-card border border-brand-border bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-brand-border px-6 py-4">
          <div className="flex items-center gap-2.5">
            <KeyRound className="h-5 w-5 text-brand-petrol" />
            <h2 id="api-key-modal-title" className="text-lg font-bold text-brand-ink">
              API Key & Budget Guardrails
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close modal"
            className="rounded-btn p-1.5 text-brand-muted hover:bg-brand-canvas hover:text-brand-ink"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 px-6 py-5">
          <div className="rounded-btn border border-brand-petrol/25 bg-brand-mintSoft px-4 py-3 text-sm">
            <div className="flex items-center justify-between font-semibold text-brand-ink">
              <span>Active Key Status</span>
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-petrol">
                <span
                  className={`h-2 w-2 rounded-full ${
                    keyStatus?.configured ? 'bg-brand-petrol' : 'bg-amber-500'
                  }`}
                />
                {keyStatus?.configured
                  ? keyStatus.source === 'ui_override'
                    ? `Custom UI Override (${keyStatus.masked_preview ?? ''})`
                    : `Default .env Key (${keyStatus.masked_preview ?? ''})`
                  : 'No API Key Configured'}
              </span>
            </div>
            <p className="mt-1 text-xs text-brand-muted">
              You can swap the fal.ai API key anytime at runtime. Leaving the override blank
              automatically falls back to <code className="font-mono">FAL_KEY</code> in{' '}
              <code className="font-mono">.env</code>.
            </p>
          </div>

          <div>
            <label
              htmlFor="custom-fal-key-input"
              className="block text-xs font-bold uppercase tracking-wide text-brand-muted"
            >
              Runtime fal.ai API Key Override (Optional)
            </label>
            <div className="mt-1.5 flex gap-2">
              <input
                id="custom-fal-key-input"
                type="password"
                value={draftKey}
                onChange={(e) => setDraftKey(e.target.value)}
                placeholder="key_id:key_secret (leave empty to use .env FAL_KEY)"
                className="flex-1 rounded-btn border border-brand-border px-3.5 py-2 text-sm text-brand-ink focus:border-brand-petrol focus:outline-none focus:ring-1 focus:ring-brand-petrol"
              />
              <button
                type="button"
                onClick={handleVerify}
                disabled={verifying}
                className="rounded-btn border border-brand-border bg-white px-3.5 py-2 text-xs font-bold text-brand-ink hover:bg-brand-canvas disabled:opacity-50"
              >
                {verifying ? 'Checking...' : 'Verify'}
              </button>
            </div>
            <p className="mt-1.5 text-xs text-brand-subtle">
              Stored only in your browser session (<code className="font-mono">sessionStorage</code>)
              and sent via <code className="font-mono">X-Fal-Key</code> header to your local FastAPI
              server.
            </p>
          </div>

          {feedback ? (
            <div
              className={`rounded-btn px-3.5 py-2.5 text-xs font-medium ${
                feedback.type === 'ok'
                  ? 'border border-brand-petrol/30 bg-brand-mintSoft text-brand-petrol'
                  : 'border border-red-200 bg-red-50 text-red-800'
              }`}
            >
              {feedback.text}
            </div>
          ) : null}

          <div className="flex items-start gap-2.5 rounded-btn border border-brand-border bg-brand-canvas px-3.5 py-3 text-xs text-brand-muted">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-petrol" />
            <div>
              <span className="font-bold text-brand-ink">Budget Protection Active:</span> Video and
              3D endpoints are strictly blocked on the server. Use{' '}
              <span className="font-semibold text-brand-petrol">Budget Test (~0.001 EUR)</span>{' '}
              models for rapid iteration and Studio Pro models for final renders.
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-brand-border bg-brand-canvas/50 px-6 py-4">
          <button
            type="button"
            onClick={handleResetToEnv}
            className="inline-flex items-center gap-1.5 rounded-btn border border-brand-border bg-white px-3.5 py-2 text-xs font-semibold text-brand-ink hover:bg-brand-canvas"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset to .env Default
          </button>

          <button
            type="button"
            onClick={handleSave}
            className="inline-flex items-center gap-2 rounded-btn bg-brand-cta px-5 py-2.5 text-sm font-bold text-white transition hover:bg-brand-ctaHover"
          >
            <ArrowRight className="h-4 w-4" />
            <span>Save Key Settings</span>
            <CheckCircle2 className="h-4 w-4 opacity-80" />
          </button>
        </div>
      </div>
    </div>
  );
}
