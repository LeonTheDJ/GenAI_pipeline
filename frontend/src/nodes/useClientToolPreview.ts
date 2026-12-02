import { useEffect, useRef, useState } from 'react';
import { useStudioStore } from '../store/useStudioStore';
import type { GenerationNode } from '../types/studio';

interface ClientToolPreviewResult {
  livePreview: string | null;
  setLivePreview: (url: string | null) => void;
  handleBakeTool: () => Promise<void>;
}

function resolveBakedDataUrl(
  freshPreview: string | null,
  fallbackPreview: string | null,
): string | null {
  if (freshPreview?.startsWith('data:image/')) {
    return freshPreview;
  }
  if (fallbackPreview?.startsWith('data:image/')) {
    return fallbackPreview;
  }
  return null;
}

export function useClientToolPreview(
  record: GenerationNode,
  computePreview: (mode?: 'preview' | 'bake') => Promise<string | null>,
  deps: ReadonlyArray<unknown>,
): ClientToolPreviewResult {
  const uiRefreshNonce = useStudioStore((s) => s.uiRefreshNonce);
  const updateToolNodeParams = useStudioStore((s) => s.updateToolNodeParams);
  const [livePreview, setLivePreview] = useState<string | null>(record.image_url ?? null);

  const computePreviewRef = useRef(computePreview);
  computePreviewRef.current = computePreview;
  const hasMountedRef = useRef(false);

  useEffect(() => {
    let cancelled = false;

    async function run(): Promise<void> {
      let rendered: string | null = null;
      try {
        rendered = await computePreviewRef.current('preview');
      } catch {
        rendered = null;
      }
      if (cancelled) return;
      setLivePreview(rendered ?? record.image_url ?? null);
    }

    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      void run();
      return () => {
        cancelled = true;
      };
    }

    const timer = window.setTimeout(() => {
      void run();
    }, 45);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [...deps, record.image_url, uiRefreshNonce]);

  async function handleBakeTool(): Promise<void> {
    const freshPreview = await computePreviewRef.current('bake');
    const baked = resolveBakedDataUrl(freshPreview, livePreview);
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
