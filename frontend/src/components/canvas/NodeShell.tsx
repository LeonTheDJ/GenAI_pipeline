import { createContext, useContext, useEffect, type CSSProperties, type ReactNode } from 'react';
import { Handle, Position, useUpdateNodeInternals } from '@xyflow/react';
import { ArrowRight, Check, Download, GitBranchPlus, Loader2, Maximize2, Star, Trash2 } from 'lucide-react';
import type { PortSpec } from '../../nodes/baseNode';
import { useStudioStore } from '../../store/useStudioStore';
import { formatDefaultStepDescription, type GenerationNode } from '../../types/studio';
import { triggerImageDownload } from '../../utils/downloadImage';
import { EditableNodeTitle } from '../ui/EditableNodeTitle';

type CardSize = 'compact' | 'wide';

interface NodeShellContextValue {
  record: GenerationNode;
  isSelected: boolean;
  size: CardSize;
}

const NodeShellContext = createContext<NodeShellContextValue | null>(null);

function useNodeShellContext(): NodeShellContextValue {
  const ctx = useContext(NodeShellContext);
  if (!ctx) {
    throw new Error('NodeShell compound components must be rendered inside <NodeShell.Root>.');
  }
  return ctx;
}

const CHECKERBOARD_STYLE: CSSProperties = {
  backgroundImage:
    'linear-gradient(45deg, #ebe5e5ff 25%, transparent 25%), linear-gradient(-45deg, #e5e7eb 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #e5e7eb 75%), linear-gradient(-45deg, transparent 75%, #e5e7eb 75%)',
  backgroundSize: '12px 12px',
  backgroundPosition: '0 0, 0 6px, 6px -6px, -6px 0',
};

function getPortColorClass(port: PortSpec, isSource: boolean): string {
  if (port.tone === 'mask' || port.dataType === 'mask') {
    return '!border-brand-ink !bg-brand-mint';
  }
  if (port.tone === 'alt' || port.dataType === 'text') {
    return '!border-brand-petrol !bg-brand-mint';
  }
  if (isSource) {
    return '!border-brand-petrol !bg-white';
  }
  return '!border-brand-petrol !bg-white';
}

export interface NodeShellRootProps {
  record: GenerationNode;
  isSelected: boolean;
  size?: CardSize;
  hasLivePreview?: boolean;
  children: ReactNode;
}

function NodeShellRoot({
  record,
  isSelected,
  size = 'compact',
  hasLivePreview = false,
  children,
}: NodeShellRootProps) {
  const uiRefreshNonce = useStudioStore((s) => s.uiRefreshNonce);
  const updateNodeInternals = useUpdateNodeInternals();

  useEffect(() => {
    updateNodeInternals(record.id);
  }, [
    record.id,
    record.operation,
    record.status,
    Boolean(record.image_url),
    Boolean(record.source_image_url),
    hasLivePreview,
    uiRefreshNonce,
    updateNodeInternals,
  ]);

  const widthClass = size === 'wide' ? 'w-[355px]' : 'w-[320px]';
  const isFavorite = Boolean(record.is_favorite);
  const borderClass = isSelected
    ? 'border-2 border-red-500 ring-2 ring-red-400'
    : isFavorite
      ? 'border-2 border-amber-400 ring-2 ring-amber-200/80'
      : 'border-brand-border hover:border-brand-petrol/60';

  return (
    <NodeShellContext.Provider value={{ record, isSelected, size }}>
      <div
        className={`relative ${widthClass} rounded-card border bg-brand-petrol shadow-md transition ${borderClass}`}
      >
        {isFavorite ? (
          <div
            title="Favorite step"
            className="pointer-events-none absolute -right-3 -top-3 z-10 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-amber-400 text-white shadow-md"
          >
            <Star className="h-4 w-4 fill-white" />
          </div>
        ) : null}
        {children}
      </div>
    </NodeShellContext.Provider>
  );
}

export interface NodeShellHeaderProps {
  icon?: ReactNode;
  subtitle: string;
  showCompareToggle?: boolean;
}

function NodeShellHeader({
  icon,
  subtitle,
  showCompareToggle = false,
}: NodeShellHeaderProps) {
  const { record, isSelected, size } = useNodeShellContext();
  const compareNodeIds = useStudioStore((s) => s.compareNodeIds);
  const toggleCompareNode = useStudioStore((s) => s.toggleCompareNode);
  const updateLocalNodeData = useStudioStore((s) => s.updateLocalNodeData);
  const persistNodePatch = useStudioStore((s) => s.persistNodePatch);
  const setPendingDeleteNodeId = useStudioStore((s) => s.setPendingDeleteNodeId);

  const isCompared = compareNodeIds.includes(record.id);
  const isFavorite = Boolean(record.is_favorite);
  const paddingClass = size === 'wide' ? 'px-3.5 py-2.5' : 'px-3 py-2';
  const bgClass = isSelected ? 'bg-brand-mint' : 'bg-brand-mintSoft/70';

  return (
    <div
      className={`flex items-center justify-between rounded-t-[10px] border-b border-brand-border ${paddingClass} ${bgClass}`}
    >
      <div className="flex min-w-0 flex-1 items-center gap-2 pr-1.5">
        {icon ? (
          <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded border border-brand-border bg-white">
            {icon}
          </div>
        ) : null}
        <div className="min-w-0 flex-1">
          <EditableNodeTitle node={record} variant="card-header" />
          <div className="px-1 text-[10px] font-semibold text-brand-petrol">{subtitle}</div>
        </div>
      </div>

      <div className="nodrag flex items-center gap-1">
        <button
          type="button"
          onClick={() => {
            updateLocalNodeData(record.id, { is_favorite: !isFavorite });
            void persistNodePatch(record.id);
          }}
          aria-label={isFavorite ? 'Remove from favorites' : 'Mark as favorite'}
          title={isFavorite ? 'Remove from favorites' : 'Mark as favorite'}
          className={`nodrag inline-flex h-6 w-6 items-center justify-center rounded border text-xs transition ${isFavorite
            ? 'border-amber-400 bg-amber-50 text-amber-500'
            : 'border-brand-border bg-white text-brand-muted hover:text-amber-500'
            }`}
        >
          <Star className={`h-3.5 w-3.5 ${isFavorite ? 'fill-amber-400' : ''}`} />
        </button>

        {showCompareToggle && record.image_url ? (
          <button
            type="button"
            onClick={() => toggleCompareNode(record.id)}
            title="Toggle Side-by-Side Compare"
            className={`nodrag inline-flex h-6 w-6 items-center justify-center rounded border text-xs ${isCompared
              ? 'border-brand-petrol bg-brand-petrol text-white'
              : 'border-brand-border bg-white text-brand-muted hover:text-brand-ink'
              }`}
          >
            <Check className="h-3.5 w-3.5" />
          </button>
        ) : null}

        <button
          type="button"
          onClick={() => setPendingDeleteNodeId(record.id)}
          aria-label="Delete node"
          title="Remove node from canvas"
          className="nodrag rounded p-1 text-brand-muted hover:bg-white hover:text-red-600"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

function NodeShellBody({ children }: { children: ReactNode }) {
  const { size } = useNodeShellContext();
  const bodyClass = size === 'wide' ? 'space-y-3 p-3.5 text-xs' : 'space-y-2.5 p-3 text-xs';
  return <div className={`${bodyClass} node-petrol-surface text-white`}>{children}</div>;
}

export interface NodeShellImagePreviewProps {
  imageSrc?: string | null;
  parentPreviewSrc?: string | null;
  isRunning?: boolean;
  runningLabel?: string;
  emptyLabel?: string;
  checkerboard?: boolean;
  badge?: string | null;
}

function NodeShellImagePreview({
  imageSrc,
  parentPreviewSrc,
  isRunning = false,
  runningLabel = 'Running on fal.ai...',
  emptyLabel,
  checkerboard = false,
  badge,
}: NodeShellImagePreviewProps) {
  const { record, size } = useNodeShellContext();
  const setPreviewModalImage = useStudioStore((s) => s.setPreviewModalImage);
  const imgHeightClass = size === 'wide' ? 'h-44' : 'h-36';

  if (isRunning) {
    return (
      <div
        className={`flex ${size === 'wide' ? 'h-40' : 'h-36'} flex-col items-center justify-center rounded-btn border border-brand-border bg-brand-canvas text-brand-petrol`}
      >
        <Loader2 className="h-5 w-5 animate-spin" />
        <span className="mt-1.5 text-[11px] font-bold">{runningLabel}</span>
      </div>
    );
  }

  if (imageSrc) {
    return (
      <div className="space-y-1">
        <div className="relative overflow-hidden rounded-btn border border-brand-border bg-brand-canvas">
          <img
            src={imageSrc}
            alt={record.label}
            className={`${imgHeightClass} w-full object-contain`}
            style={checkerboard ? CHECKERBOARD_STYLE : undefined}
          />
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setPreviewModalImage({
                src: imageSrc,
                title: `${record.label} • Step #${record.step_index}`,
              });
            }}
            aria-label="Open full scale image viewer"
            title="Open full scale viewer"
            className="nodrag absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded bg-black/65 text-white transition hover:bg-brand-petrol"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
          {badge ? (
            <span className="absolute bottom-1.5 right-1.5 rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-semibold text-white">
              {badge}
            </span>
          ) : null}
        </div>
        <div className="flex justify-end">
          <a
            href={imageSrc}
            download={`${record.id}.png`}
            onClick={(e) => {
              e.stopPropagation();
              void triggerImageDownload(e, imageSrc, `${record.id}.png`);
            }}
            aria-label="Download image"
            title="Download image"
            className="nodrag inline-flex h-6 w-6 items-center justify-center rounded border border-white/25 bg-white/15 text-white transition hover:bg-white hover:text-brand-petrol"
          >
            <Download className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>
    );
  }

  if (parentPreviewSrc) {
    return (
      <div className="flex items-center gap-2.5 rounded-btn border border-dashed border-white/50 bg-white p-2">
        <img
          src={parentPreviewSrc}
          alt="Parent input"
          className="h-12 w-12 rounded object-cover"
        />
        <div className="text-[11px] text-brand-muted">
          <div className="font-bold text-brand-petrol">Ready to Transform Parent Image</div>
          <div>Enter prompt/edit below and click Run Node.</div>
        </div>
      </div>
    );
  }

  if (emptyLabel) {
    return (
      <div className="flex h-28 items-center justify-center rounded-btn border border-dashed border-white/40 bg-white/10 px-3 text-center text-[11px] text-white">
        {emptyLabel}
      </div>
    );
  }

  return null;
}

function NodeShellStepSubtitle() {
  const { record } = useNodeShellContext();
  return (
    <div className="px-0.5 text-[10px] font-semibold text-white/85">
      {formatDefaultStepDescription(record)}
    </div>
  );
}

export interface NodeShellPortsProps {
  inputs: readonly PortSpec[];
  outputs: readonly PortSpec[];
}

function NodeShellPorts({ inputs, outputs }: NodeShellPortsProps) {
  const { size } = useNodeShellContext();
  const negMarginClass = size === 'wide' ? '-mx-3.5' : '-mx-3';
  const leftPadClass = size === 'wide' ? 'pl-4 pr-2' : 'pl-3.5 pr-2';
  const rightPadClass = size === 'wide' ? 'pl-2 pr-4' : 'pl-2 pr-3.5';

  return (
    <div
      className={`${negMarginClass} flex items-start justify-between border-y border-white/20 bg-white/10 py-1.5`}
    >
      <div className="flex flex-col gap-1.5">
        {inputs.map((port) => (
          <div key={port.id} className={`relative flex h-5 items-center ${leftPadClass}`}>
            <Handle
              type="target"
              position={Position.Left}
              id={port.id}
              style={{ top: '50%', left: 0 }}
              title={`${port.label} input (1 wire)`}
              className={`!h-3.5 !w-3.5 !border-2 ${getPortColorClass(port, false)}`}
            />
            <span className="text-[11px] font-semibold text-white">{port.label}</span>
          </div>
        ))}
      </div>

      <div className="ml-auto flex flex-col items-end gap-1.5">
        {outputs.map((port) => (
          <div key={port.id} className={`relative flex h-5 items-center ${rightPadClass}`}>
            <span className="text-[11px] font-semibold text-white">{port.label}</span>
            <Handle
              type="source"
              position={Position.Right}
              id={port.id}
              style={{ top: '50%', right: 0 }}
              title={`${port.label} output`}
              className={`!h-3.5 !w-3.5 !border-2 ${getPortColorClass(port, true)}`}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

function NodeShellErrorBanner() {
  const { record } = useNodeShellContext();
  if (record.status !== 'error' || !record.error_message) {
    return null;
  }
  return (
    <div className="rounded-btn border border-red-200 bg-red-50 px-2.5 py-2 text-[11px] text-red-700">
      {record.error_message}
    </div>
  );
}

export interface NodeShellBakeButtonProps {
  label?: string;
  disabled?: boolean;
  onBake: () => void;
}

function NodeShellBakeButton({
  label = 'Bake Output',
  disabled = false,
  onBake,
}: NodeShellBakeButtonProps) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onBake}
      className="nodrag mt-1 inline-flex w-full items-center justify-center gap-1 rounded-btn bg-white py-1.5 text-[11px] font-bold text-brand-petrol shadow-sm transition hover:bg-brand-mint disabled:opacity-40"
    >
      <Check className="h-3 w-3" />
      <span>{label}</span>
    </button>
  );
}

export interface NodeShellGenerationFooterProps {
  showRunButton?: boolean;
}

function NodeShellGenerationFooter({ showRunButton = true }: NodeShellGenerationFooterProps) {
  const { record } = useNodeShellContext();
  const runCanvasNode = useStudioStore((s) => s.runCanvasNode);
  const addCanvasDraftNode = useStudioStore((s) => s.addCanvasDraftNode);

  if (!showRunButton && !record.image_url) {
    return null;
  }

  const runLabel = record.status === 'completed' ? 'Re-Run Node' : 'Run Node';

  return (
    <div className="nodrag flex items-center gap-2 pt-1">
      {showRunButton ? (
        <button
          type="button"
          disabled={record.status === 'running'}
          onClick={() => void runCanvasNode(record.id)}
          className="nodrag flex flex-1 items-center justify-center gap-1.5 rounded-btn bg-white px-3 py-2 text-xs font-bold text-brand-petrol shadow-sm transition hover:bg-brand-mint disabled:opacity-50"
        >
          <ArrowRight className="h-3.5 w-3.5" />
          <span>{runLabel}</span>
        </button>
      ) : null}

      {record.image_url ? (
        <button
          type="button"
          onClick={() => void addCanvasDraftNode(record.id, 'edit')}
          title="Branch a child Refine/Restyle node from this output"
          className="nodrag inline-flex items-center gap-1 rounded-btn border border-white/80 bg-white/95 px-2.5 py-2 text-xs font-bold text-brand-petrol transition hover:bg-white"
        >
          <GitBranchPlus className="h-3.5 w-3.5" />
          <span>Branch</span>
        </button>
      ) : null}
    </div>
  );
}

export const NodeShell = {
  Root: NodeShellRoot,
  Header: NodeShellHeader,
  Body: NodeShellBody,
  ImagePreview: NodeShellImagePreview,
  StepSubtitle: NodeShellStepSubtitle,
  Ports: NodeShellPorts,
  ErrorBanner: NodeShellErrorBanner,
  BakeButton: NodeShellBakeButton,
  GenerationFooter: NodeShellGenerationFooter,
};
