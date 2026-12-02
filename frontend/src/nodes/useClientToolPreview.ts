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
      let rendered: string | null = null;
      try {
        rendered = await computePreview();
      } catch {
        rendered = null;
      }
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
    const freshPreview = await computePreview();
    const baked =
      freshPreview && freshPreview.startsWith('data:image/')
        ? freshPreview
        : livePreview && livePreview.startsWith('data:image/')
          ? livePreview
          : null;
    if (!baked) return;
    setLivePreview(baked);
    const latestNode = useStudioStore
      .getState()
      .activeSession?.nodes.find((n) => n.id === record.id);
    await updateToolNodeParams(
      record.id,
      latestNode?.tool_params ?? record.tool_params ?? {},
      baked,
    );
  }

  return {
    livePreview,
    setLivePreview,
    handleBakeTool,
  };
}
