import { useEffect } from 'react';
import type { GenerationNode } from '../../types/studio';
import { AddTextStyledDrawerPanel } from './tools/AddTextStyledDrawerPanel';
import { BlendDrawerPanel } from './tools/BlendDrawerPanel';
import { BlurDrawerPanel } from './tools/BlurDrawerPanel';
import { ColorCorrectDrawerPanel } from './tools/ColorCorrectDrawerPanel';
import { RemoveBgDrawerPanel } from './tools/RemoveBgDrawerPanel';
import { TransformDrawerPanel } from './tools/TransformDrawerPanel';
import { UpscaleDrawerPanel } from './tools/UpscaleDrawerPanel';
import { useStudioToolSession } from './tools/useStudioToolSession';

export interface StudioToolDrawerProps {
  selectedNode: GenerationNode;
  onPreviewChange: (previewUrl: string | null) => void;
  onTriggerUpload: () => void;
}

export function StudioToolDrawer({
  selectedNode,
  onPreviewChange,
  onTriggerUpload,
}: StudioToolDrawerProps) {
  const session = useStudioToolSession(selectedNode, onPreviewChange);
  const { activeStudioTool } = session;

  useEffect(() => {
    onPreviewChange(null);
  }, [activeStudioTool, selectedNode.id, onPreviewChange]);

  switch (activeStudioTool) {
    case 'color_correct':
      return <ColorCorrectDrawerPanel session={session} onPreviewChange={onPreviewChange} />;
    case 'blur':
      return <BlurDrawerPanel session={session} onPreviewChange={onPreviewChange} />;
    case 'add_text_styled':
      return <AddTextStyledDrawerPanel session={session} onPreviewChange={onPreviewChange} />;
    case 'remove_bg':
      return <RemoveBgDrawerPanel session={session} onPreviewChange={onPreviewChange} />;
    case 'upscale':
      return <UpscaleDrawerPanel session={session} onPreviewChange={onPreviewChange} />;
    case 'transform':
      return <TransformDrawerPanel session={session} onPreviewChange={onPreviewChange} />;
    case 'blend':
      return (
        <BlendDrawerPanel
          session={session}
          onPreviewChange={onPreviewChange}
          onTriggerUpload={onTriggerUpload}
        />
      );
    case 'none':
    default:
      return null;
  }
}
