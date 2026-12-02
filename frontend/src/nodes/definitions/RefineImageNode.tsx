import { NodeShell } from '../../components/canvas/NodeShell';
import {
  CanvasFormatSelect,
  CanvasPromptEditor,
} from '../../components/shared/CanvasPromptFormatFields';
import { ModelParametersForm } from '../../components/shared/ModelParametersForm';
import { getLatestSessionPrompts } from '../../components/shared/PromptHelperDropdowns';
import {
  Img2ImgModelSelect,
  RefineQualityDropdown,
} from '../../components/shared/RefineQualityFields';
import { CollapsibleSection } from '../../components/ui/CollapsibleSection';
import { useStudioStore } from '../../store/useStudioStore';
import type { AdvancedParametersInput, NodeOperation } from '../../types/studio';
import { BaseCanvasNode, type CanvasNodeViewProps, type PortSpec } from '../baseNode';
import { useResolvedNodeInputs } from '../useResolvedNodeInputs';

const INPUT_PORTS: readonly PortSpec[] = [
  { id: 'image', label: 'image', dataType: 'image' },
  { id: 'text', label: 'text', dataType: 'text', tone: 'alt' },
];

const OUTPUT_PORTS: readonly PortSpec[] = [
  { id: 'image', label: 'image', dataType: 'image', tone: 'alt' },
];

function RefineImageNodeView({ record, isSelected }: CanvasNodeViewProps) {
  const models = useStudioStore((s) => s.models);
  const nodes = useStudioStore((s) => s.activeSession?.nodes ?? []);
  const updateLocalNodeData = useStudioStore((s) => s.updateLocalNodeData);
  const persistNodePatch = useStudioStore((s) => s.persistNodePatch);
  const { textUpstream } = useResolvedNodeInputs(record);

  const modelDesc = models.find((m) => m.id === record.model_id);
  const img2imgModels = models.filter((m) => m.requires_source_image);
  const latestPrompts = getLatestSessionPrompts(nodes);

  const subtitle = modelDesc
    ? `${record.model_name} • ${modelDesc.cost_label}`
    : record.model_name;

  function applyRefinePatch(modelId: string, parameters: AdvancedParametersInput): void {
    updateLocalNodeData(record.id, {
      model_id: modelId,
      operation: 'edit',
      parameters,
    });
    void persistNodePatch(record.id);
  }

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
            <RefineQualityDropdown
              modelId={record.model_id}
              activeModel={modelDesc}
              compact
              onSelect={({ modelId, parameters }) => applyRefinePatch(modelId, parameters)}
            />
          </div>

          <CanvasFormatSelect nodeId={record.id} aspectRatio={record.aspect_ratio} />
        </div>

        <CanvasPromptEditor
          record={record}
          textUpstream={textUpstream}
          label="Edit Instruction"
          placeholder="Describe visual modification or style..."
          latestPrompts={latestPrompts}
        />

        <CollapsibleSection
          title="Advanced Parameters"
          defaultOpen={record.status === 'draft' || Boolean(record.parameters?.strength)}
          compact
        >
          <Img2ImgModelSelect
            modelId={record.model_id}
            img2imgModels={img2imgModels}
            onSelect={({ modelId, parameters }) => applyRefinePatch(modelId, parameters)}
          />
          {modelDesc ? (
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

export class RefineImageNodeDefinition extends BaseCanvasNode {
  readonly operation: NodeOperation = 'edit';
  readonly title: string = 'Instructional Edit';
  readonly category = 'generation' as const;
  readonly Component = RefineImageNodeView;
  readonly inputPorts = INPUT_PORTS;
  readonly outputPorts = OUTPUT_PORTS;
}
