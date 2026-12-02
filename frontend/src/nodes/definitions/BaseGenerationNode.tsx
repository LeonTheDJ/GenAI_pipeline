import { Sparkles } from 'lucide-react';
import { NodeShell } from '../../components/canvas/NodeShell';
import {
  CanvasFormatSelect,
  CanvasPromptEditor,
} from '../../components/shared/CanvasPromptFormatFields';
import { ModelParametersForm } from '../../components/shared/ModelParametersForm';
import { BaseQualityDropdown } from '../../components/shared/RefineQualityFields';
import { CollapsibleSection } from '../../components/ui/CollapsibleSection';
import { useStudioStore } from '../../store/useStudioStore';
import { BaseCanvasNode, type CanvasNodeViewProps, type PortSpec } from '../baseNode';
import { useResolvedNodeInputs } from '../useResolvedNodeInputs';

const INPUT_PORTS: readonly PortSpec[] = [
  { id: 'image', label: 'image', dataType: 'image' },
  { id: 'text', label: 'text', dataType: 'text', tone: 'alt' },
];

const OUTPUT_PORTS: readonly PortSpec[] = [
  { id: 'image', label: 'image', dataType: 'image', tone: 'alt' },
];

function BaseGenerationNodeView({ record, isSelected }: CanvasNodeViewProps) {
  const models = useStudioStore((s) => s.models);
  const updateLocalNodeData = useStudioStore((s) => s.updateLocalNodeData);
  const persistNodePatch = useStudioStore((s) => s.persistNodePatch);
  const { textUpstream } = useResolvedNodeInputs(record);

  const modelDesc = models.find((m) => m.id === record.model_id);
  const baseModels = models.filter((m) => !m.requires_source_image);
  const budgetModels = baseModels.filter((m) => m.cost_tier === 'budget');
  const studioModels = baseModels.filter((m) => m.cost_tier === 'studio');

  const subtitle = modelDesc
    ? `${record.model_name} • ${modelDesc.cost_label}`
    : record.model_name;

  return (
    <NodeShell.Root record={record} isSelected={isSelected} size="wide">
      <NodeShell.Header subtitle={subtitle} showCompareToggle />

      <NodeShell.Body>
        <NodeShell.ImagePreview
          imageSrc={record.image_url}
          parentPreviewSrc={record.source_image_url}
          isRunning={record.status === 'running'}
          badge={record.image_url ? record.effective_aspect_ratio : null}
        />

        <NodeShell.StepSubtitle />
        <NodeShell.Ports inputs={INPUT_PORTS} outputs={OUTPUT_PORTS} />
        <NodeShell.ErrorBanner />

        <div className="nodrag grid grid-cols-3 gap-2">
          <div className="col-span-2">
            <BaseQualityDropdown
              modelId={record.model_id}
              activeModel={modelDesc}
              compact
              onSelect={(modelId) => {
                updateLocalNodeData(record.id, { model_id: modelId });
                void persistNodePatch(record.id);
              }}
            />
          </div>

          <CanvasFormatSelect nodeId={record.id} aspectRatio={record.aspect_ratio} />
        </div>

        <CanvasPromptEditor
          record={record}
          textUpstream={textUpstream}
          label="Prompt"
          placeholder="Describe visual output or scene..."
        />

        <CollapsibleSection
          title="Advanced Parameters"
          defaultOpen={record.status === 'draft' || Boolean(record.parameters?.strength)}
          compact
        >
          <div>
            <label className="block text-[11px] font-medium text-brand-muted [.node-petrol-surface_&]:text-white/90">
              Model
            </label>
            <select
              value={record.model_id}
              onChange={(e) => {
                updateLocalNodeData(record.id, { model_id: e.target.value });
                void persistNodePatch(record.id);
              }}
              className="nodrag mt-0.5 w-full rounded border border-brand-border bg-white px-2 py-1 text-xs text-brand-ink"
            >
              <optgroup label="Budget Test Tier (~0.001–0.003 EUR)">
                {budgetModels.map((model) => (
                  <option key={model.id} value={model.id}>
                    {model.name} ({model.cost_label})
                  </option>
                ))}
              </optgroup>
              <optgroup label="Studio Pro Tier (~0.03–0.14 EUR)">
                {studioModels.map((model) => (
                  <option key={model.id} value={model.id}>
                    {model.name} ({model.cost_label})
                  </option>
                ))}
              </optgroup>
            </select>
          </div>
          {modelDesc && modelDesc.advanced_parameters.length > 0 ? (
            <ModelParametersForm
              specs={modelDesc.advanced_parameters}
              values={record.parameters}
              fallbackSeed={record.seed}
              onChange={(parameters) => updateLocalNodeData(record.id, { parameters })}
              onCommit={() => void persistNodePatch(record.id)}
            />
          ) : null}
        </CollapsibleSection>

        <NodeShell.GenerationFooter />
      </NodeShell.Body>
    </NodeShell.Root>
  );
}

export class BaseGenerationNodeDefinition extends BaseCanvasNode {
  readonly operation = 'generate' as const;
  readonly title = 'Base Generation';
  readonly paletteLabel = 'Generate';
  readonly category = 'generation' as const;
  readonly icon = Sparkles;
  readonly showInCanvasPalette = true;
  readonly Component = BaseGenerationNodeView;
  readonly inputPorts = INPUT_PORTS;
  readonly outputPorts = OUTPUT_PORTS;
}
