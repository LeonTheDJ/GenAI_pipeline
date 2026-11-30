import type { ReactNode } from 'react';
import { Check, Loader2, X } from 'lucide-react';
import type { GenerationNode } from '../../../types/studio';
import { EditableNodeTitle } from '../../ui/EditableNodeTitle';

export interface ToolDrawerRootProps {
  children: ReactNode;
}

function ToolDrawerRoot({ children }: ToolDrawerRootProps) {
  return <div className="flex-1 space-y-4 overflow-y-auto bg-white p-5">{children}</div>;
}

export interface ToolDrawerHeaderProps {
  icon: ReactNode;
  title: string;
  subtitle: string;
  onClose: () => void;
}

function ToolDrawerHeader({ icon, title, subtitle, onClose }: ToolDrawerHeaderProps) {
  return (
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-2">
        <div className="flex h-7 w-7 items-center justify-center rounded bg-brand-mint text-brand-petrol">
          {icon}
        </div>
        <div>
          <h3 className="text-xs font-bold text-brand-ink">{title}</h3>
          <span className="text-[10px] font-semibold text-brand-petrol">{subtitle}</span>
        </div>
      </div>
      <button
        type="button"
        onClick={onClose}
        className="rounded p-1 text-brand-muted hover:bg-white hover:text-brand-ink"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

export interface ToolDrawerStepNameProps {
  selectedNode: GenerationNode;
  visible: boolean;
}

function ToolDrawerStepName({ selectedNode, visible }: ToolDrawerStepNameProps) {
  if (!visible) return null;
  return <EditableNodeTitle node={selectedNode} variant="panel-box" />;
}

export interface ToolDrawerCommitFooterProps {
  primaryLabel: string;
  isCommitting: boolean;
  disabled?: boolean;
  canSaveAsNew?: boolean;
  onCommitPrimary: () => void;
  onCommitAsNew?: () => void;
}

function ToolDrawerCommitFooter({
  primaryLabel,
  isCommitting,
  disabled = false,
  canSaveAsNew = false,
  onCommitPrimary,
  onCommitAsNew,
}: ToolDrawerCommitFooterProps) {
  return (
    <div className="space-y-1.5">
      <button
        type="button"
        disabled={isCommitting || disabled}
        onClick={onCommitPrimary}
        className="flex w-full items-center justify-center gap-1.5 rounded-btn bg-brand-cta py-2 text-xs font-bold text-white hover:bg-brand-ctaHover disabled:opacity-50"
      >
        {isCommitting ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <Check className="h-3.5 w-3.5" />
        )}
        <span>{primaryLabel}</span>
      </button>

      {canSaveAsNew && onCommitAsNew ? (
        <button
          type="button"
          disabled={isCommitting || disabled}
          onClick={onCommitAsNew}
          className="flex w-full items-center justify-center gap-1 rounded-btn border border-brand-border bg-brand-canvas py-1.5 text-[11px] font-bold text-brand-ink hover:bg-brand-mintSoft disabled:opacity-50"
        >
          <span>Save as New Downstream Step</span>
        </button>
      ) : null}
    </div>
  );
}

export const ToolDrawerShell = {
  Root: ToolDrawerRoot,
  Header: ToolDrawerHeader,
  StepName: ToolDrawerStepName,
  CommitFooter: ToolDrawerCommitFooter,
};
