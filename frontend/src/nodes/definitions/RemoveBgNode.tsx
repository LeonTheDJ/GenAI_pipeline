import { useState } from 'react';
import { Play } from 'lucide-react';
import { NodeShell } from '../../components/canvas/NodeShell';
import { RemoveBgIcon } from '../../components/icons/StudioIcons';
import { useStudioStore } from '../../store/useStudioStore';
import type { RemoveBgModelId } from '../../types/studio';
import { BaseCanvasNode, type CanvasNodeViewProps, type PortSpec } from '../baseNode';
import { useResolvedNodeInputs } from '../useResolvedNodeInputs';

const INPUT_PORTS: readonly PortSpec[] = [
  { id: 'input', label: 'image', dataType: 'image' },
];

const OUTPUT_PORTS: readonly PortSpec[] = [
  { id: 'image', label: 'image', dataType: 'image' },
  { id: 'mask', label: 'mask', dataType: 'mask', tone: 'mask' },
];

function resolveInitialRemBgModel(rawModelId: string): RemoveBgModelId {
  if (
    rawModelId === 'fal-ai/birefnet/v2' ||
    rawModelId === 'fal-ai/bria/background/remove'
  ) {
    return rawModelId;
  }
  return 'fal-ai/birefnet';
}

function RemoveBgNodeView({ record, isSelected }: CanvasNodeViewProps) {
  const runRemoveBackground = useStudioStore((s) => s.runRemoveBackground);
  const generatingNodeIds = useStudioStore((s) => s.generatingNodeIds);
  const { primaryUpstream } = useResolvedNodeInputs(record);

  const [showMaskPreview, setShowMaskPreview] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [remBgModel, setRemBgModel] = useState<RemoveBgModelId>(() =>
    resolveInitialRemBgModel(record.model_id),
  );

  const isRunning = record.status === 'running' || generatingNodeIds.includes(record.id);
  const subtitle = `${record.model_name || 'BiRefNet'} • ~${record.estimated_cost_eur.toFixed(3)}€`;

  let previewUrl = record.image_url;
  if (showMaskPreview && record.mask_url) {
    previewUrl = record.mask_url;
  }

  return (
    <NodeShell.Root record={record} isSelected={isSelected}>
      <NodeShell.Header
        icon={<RemoveBgIcon size={16} className="text-brand-petrol" />}
        subtitle={subtitle}
        showCompareToggle
      />

      <NodeShell.Body>
        <div>
          <NodeShell.ImagePreview
            imageSrc={previewUrl}
            isRunning={isRunning}
            runningLabel="Running AI segmentation..."
            emptyLabel="Wire an image input to preview"
            checkerboard
          />
          <div className="mt-1">
            <NodeShell.StepSubtitle />
          </div>
        </div>

        <NodeShell.Ports inputs={INPUT_PORTS} outputs={OUTPUT_PORTS} />
        <NodeShell.ErrorBanner />

        <div className="nodrag nowheel space-y-2">
          <button
            type="button"
            onClick={() => setShowAdvanced((prev) => !prev)}
            className="nodrag text-[10px] font-bold text-white/95 hover:text-brand-mint hover:underline"
          >
            {showAdvanced ? '▾ Hide Advanced Options' : '▸ Advanced Options (Model)'}
          </button>

          {showAdvanced ? (
            <select
              value={remBgModel}
              onChange={(e) => setRemBgModel(e.target.value as RemoveBgModelId)}
              className="nodrag w-full rounded border border-brand-border bg-white px-2 py-1 text-[11px] font-semibold text-brand-ink"
            >
              <option value="fal-ai/birefnet">BiRefNet Fast (~0.001€)</option>
              <option value="fal-ai/birefnet/v2">BiRefNet v2 Fine Edges (~0.002€)</option>
              <option value="fal-ai/bria/background/remove">Bria Commercial (~0.018€)</option>
            </select>
          ) : null}

          <div className="flex items-center justify-between gap-2">
            {record.mask_url ? (
              <button
                type="button"
                onClick={() => setShowMaskPreview((prev) => !prev)}
                className="nodrag rounded-btn border border-white/80 bg-white px-2.5 py-1.5 text-[11px] font-bold text-brand-ink hover:bg-brand-mint"
              >
                {showMaskPreview ? 'Show Cutout' : 'Show Mask'}
              </button>
            ) : null}

            <button
              type="button"
              disabled={!primaryUpstream || isRunning}
              onClick={() => {
                if (primaryUpstream) {
                  void runRemoveBackground(primaryUpstream.id, record.id, remBgModel);
                }
              }}
              className="nodrag ml-auto inline-flex items-center gap-1 rounded-btn bg-white px-3 py-1.5 text-[11px] font-bold text-brand-petrol shadow-sm transition hover:bg-brand-mint disabled:opacity-40"
            >
              <Play className="h-3 w-3" />
              <span>Run Remove Bg</span>
            </button>
          </div>
        </div>
      </NodeShell.Body>
    </NodeShell.Root>
  );
}

export class RemoveBgNodeDefinition extends BaseCanvasNode {
  readonly operation = 'remove_bg' as const;
  readonly title = 'Remove Background';
  readonly paletteLabel = 'Remove Bg';
  readonly studioToolbarLabel = 'Remove Bg';
  readonly category = 'tool' as const;
  readonly icon = RemoveBgIcon;
  readonly showInCanvasPalette = true;
  readonly isStudioTool = true;
  readonly Component = RemoveBgNodeView;
  readonly inputPorts = INPUT_PORTS;
  readonly outputPorts = OUTPUT_PORTS;
}
