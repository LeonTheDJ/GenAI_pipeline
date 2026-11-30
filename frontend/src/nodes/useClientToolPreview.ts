import { useEffect, useState } from 'react';
import { useStudioStore } from '../store/useStudioStore';
import type { GenerationNode } from '../types/studio';

export interface ClientToolPreviewResult {
  livePreview: string | null;
  setLivePreview: (url: string | null) => void;
  handleBakeTool: () => Promise<void>;
}

export function useClientToolPreview(
  record: GenerationNode,
  computePreview: () => Promise<string | null>,
  deps: ReadonlyArray<unknown>,
): ClientToolPreviewResult {
  const uiRefreshNonce = useStudioStore((s) => s.uiRefreshNonce);
  const updateToolNodeParams = useStudioStore((s) => s.updateToolNodeParams);
  const [livePreview, setLivePreview] = useState<string | null>(record.image_url ?? null);

  useEffect(() => {
    let cancelled = false;

    async function run(): Promise<void> {
      const rendered = await computePreview();
      if (cancelled) return;
      if (rendered) {
        setLivePreview(rendered);
      } else if (record.image_url) {
        setLivePreview(record.image_url);
      } else {
        setLivePreview(null);
      }
    }

    void run();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, record.image_url, uiRefreshNonce]);

  async function handleBakeTool(): Promise<void> {
    if (!livePreview) return;
    await updateToolNodeParams(record.id, record.tool_params ?? {}, livePreview);
  }

  return {
    livePreview,
    setLivePreview,
    handleBakeTool,
  };
}
