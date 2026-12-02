import { useState, type ReactNode } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';

export interface CollapsibleSectionProps {
  title: string;
  defaultOpen?: boolean;
  compact?: boolean;
  children: ReactNode;
}

export function CollapsibleSection({
  title,
  defaultOpen = false,
  compact = false,
  children,
}: CollapsibleSectionProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const paddingClass = compact ? 'p-2.5' : 'p-3';
  const titleSizeClass = compact ? 'text-[11px]' : 'text-xs';

  return (
    <div
      className={`nodrag nowheel rounded-btn border border-brand-border bg-brand-canvas/50 [.node-petrol-surface_&]:border-white/25 [.node-petrol-surface_&]:bg-white/10 ${paddingClass}`}
    >
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className={`nodrag flex w-full items-center justify-between font-bold text-brand-ink [.node-petrol-surface_&]:text-white ${titleSizeClass}`}
      >
        <span>{title}</span>
        {isOpen ? (
          <ChevronUp className="h-3.5 w-3.5 text-brand-petrol [.node-petrol-surface_&]:text-white" />
        ) : (
          <ChevronDown className="h-3.5 w-3.5 text-brand-muted [.node-petrol-surface_&]:text-white/80" />
        )}
      </button>

      {isOpen ? (
        <div className="mt-2.5 space-y-2.5 border-t border-brand-border pt-2.5 [.node-petrol-surface_&]:border-white/20">
          {children}
        </div>
      ) : null}
    </div>
  );
}
