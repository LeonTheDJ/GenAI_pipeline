import { useState } from 'react';
import { Play } from 'lucide-react';
import { NodeShell } from '../../components/canvas/NodeShell';
import { UpscaleIcon } from '../../components/icons/StudioIcons';
import { UpscaleFields, computeUpscalePlan } from '../../components/shared/UpscaleFields';
import { useStudioStore } from '../../store/useStudioStore';
import {
  UPSCALE_MODELS,
  UPSCALE_QUALITY_MODELS,
  type UpscaleModelId,
  type UpscalePreset,
} from '../../types/studio';
import { BaseCanvasNode, type CanvasNodeViewProps, type PortSpec } from '../baseNode';
import { useResolvedNodeInputs } from '../useResolvedNodeInputs';

const INPUT_PORTS: readonly PortSpec[] = [
  { id: 'input', label: 'image', dataType: 'image' },
];

const OUTPUT_PORTS: readonly PortSpec[] = [
  { id: 'image', label: 'image', dataType: 'image' },
];

function resolveInitialUpscaleModel(rawModelId: string): UpscaleModelId {
  const matched = UPSCALE_MODELS.find((m) => m.id === rawModelId);
  return matched ? matched.id : UPSCALE_QUALITY_MODELS.medium;
}

function UpscaleImageView({ record, isSelected }: CanvasNodeViewProps) {
  const runUpscaleImage = useStudioStore((s) => s.runUpscaleImage);
  const generatingNodeIds = useStudioStore((s) => s.generatingNodeIds);
  const { primaryUpstream } = useResolvedNodeInputs(record);

  const inputWidth = primaryUpstream?.width ?? 1024;
  const inputHeight = primaryUpstream?.height ?? 1024;

  const [preset, setPreset] = useState<UpscalePreset>('2k');
  const [customWidth, setCustomWidth] = useState<number>(() =>
    Math.min(4096, inputWidth * 2),
  );
  const [customHeight, setCustomHeight] = useState<number>(() =>
    Math.min(4096, inputHeight * 2),
  );
  const [modelId, setModelId] = useState<UpscaleModelId>(() =>
    resolveInitialUpscaleModel(record.model_id),
  );

  const plan = computeUpscalePlan(inputWidth, inputHeight, preset, customWidth, customHeight);
  const isRunning = record.status === 'running' || generatingNodeIds.includes(record.id);
  const subtitle = `${record.model_name || 'Real-ESRGAN'} • ~${record.estimated_cost_eur.toFixed(3)}€`;

  return (
    <NodeShell.Root record={record} isSelected={isSelected}>
      <NodeShell.Header
        icon={<UpscaleIcon size={16} className="text-brand-petrol" />}
        subtitle={subtitle}
        showCompareToggle
      />

      <NodeShell.Body>
        <div>
          <NodeShell.ImagePreview
            imageSrc={record.image_url}
            isRunning={isRunning}
            runningLabel="Upscaling image with AI..."
            emptyLabel="Wire an image input to upscale"
            checkerboard
          />
          <div className="mt-1">
            <NodeShell.StepSubtitle />
          </div>
        </div>

        <NodeShell.Ports inputs={INPUT_PORTS} outputs={OUTPUT_PORTS} />
        <NodeShell.ErrorBanner />

        <div className="nodrag nowheel space-y-2">
          <UpscaleFields
            inputWidth={inputWidth}
            inputHeight={inputHeight}
            preset={preset}
            customWidth={customWidth}
            customHeight={customHeight}
            modelId={modelId}
            compact
            onPresetChange={setPreset}
            onCustomDimensionsChange={(w, h) => {
              setCustomWidth(w);
              setCustomHeight(h);
            }}
            onModelChange={setModelId}
          />

          <div className="flex items-center justify-end">
            <button
              type="button"
              disabled={!primaryUpstream || isRunning || plan.noUpscaleNeeded}
              onClick={() => {
                if (primaryUpstream && !plan.noUpscaleNeeded) {
                  void runUpscaleImage(
                    primaryUpstream.id,
                    plan.effectiveWidth,
                    plan.effectiveHeight,
                    record.id,
                    modelId,
                  );
                }
              }}
              className="nodrag inline-flex items-center gap-1 rounded-btn bg-white px-3 py-1.5 text-[11px] font-bold text-brand-petrol shadow-sm transition hover:bg-brand-mint disabled:opacity-40"
            >
              <Play className="h-3 w-3" />
              <span>Run Upscale</span>
            </button>
          </div>
        </div>
      </NodeShell.Body>
    </NodeShell.Root>
  );
}

export class UpscaleImageNodeDefinition extends BaseCanvasNode {
  readonly operation = 'upscale' as const;
  readonly title = 'Upscale Image';
  readonly paletteLabel = 'Upscale';
  readonly studioToolbarLabel = 'Upscale';
  readonly category = 'tool' as const;
  readonly icon = UpscaleIcon;
  readonly showInCanvasPalette = true;
  readonly isStudioTool = true;
  readonly Component = UpscaleImageView;
  readonly inputPorts = INPUT_PORTS;
  readonly outputPorts = OUTPUT_PORTS;
}
