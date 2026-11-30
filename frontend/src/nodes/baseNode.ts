import type { ComponentType } from 'react';
import type { GenerationNode, NodeOperation } from '../types/studio';

export type PortDataType = 'image' | 'mask' | 'text';
export type PortTone = 'default' | 'alt' | 'mask';

export interface PortSpec {
  id: string;
  label: string;
  dataType: PortDataType;
  tone?: PortTone;
}

export type CanvasNodeViewProps = {
  record: GenerationNode;
  isSelected: boolean;
};

export interface NodeIconProps {
  size?: number | string;
  className?: string;
}

export interface ResolvedHandleResult {
  handle: string | null;
  error?: string;
}

/**
 * Abstract parent class for all Node Canvas nodes.
 * Mirrors backend BaseImageModelAdapter: each node subclasses BaseCanvasNode in a single file
 * to declare its ports, metadata, default parameters, connection rules, and React view component.
 */
export abstract class BaseCanvasNode {
  abstract readonly operation: NodeOperation;
  abstract readonly title: string;
  abstract readonly category: 'generation' | 'source' | 'tool';
  abstract readonly Component: ComponentType<CanvasNodeViewProps>;

  readonly paletteLabel?: string;
  readonly studioToolbarLabel?: string;
  readonly icon?: ComponentType<NodeIconProps>;
  readonly inputPorts: readonly PortSpec[] = [];
  readonly outputPorts: readonly PortSpec[] = [
    { id: 'image', label: 'image', dataType: 'image' },
  ];
  readonly showInCanvasPalette: boolean = false;
  readonly isStudioTool: boolean = false;

  getDefaultToolParams(): Record<string, unknown> {
    return {};
  }

  getDefaultTargetHandle(): string | undefined {
    return this.inputPorts[0]?.id;
  }

  normalizeSourceHandle(rawHandle?: string | null): string | undefined {
    if (this.outputPorts.length === 0) {
      return undefined;
    }
    const matched = this.outputPorts.find((port) => port.id === rawHandle);
    return (matched ?? this.outputPorts[0]).id;
  }

  normalizeTargetHandle(
    rawHandle: string | null | undefined,
    sourceOp?: NodeOperation,
  ): string | undefined {
    if (this.inputPorts.length === 0) {
      return undefined;
    }
    if (rawHandle) {
      const exact = this.inputPorts.find((port) => port.id === rawHandle);
      if (exact) {
        return exact.id;
      }
    }
    if (sourceOp === 'text') {
      const textPort = this.inputPorts.find((port) => port.dataType === 'text');
      if (textPort) {
        return textPort.id;
      }
    }
    const primaryNonText = this.inputPorts.find((port) => port.dataType !== 'text');
    return (primaryNonText ?? this.inputPorts[0]).id;
  }

  resolveConnectTargetHandle(
    rawHandle: string | null | undefined,
    sourceOp: NodeOperation,
    _existingTargetHandles?: ReadonlySet<string>,
  ): ResolvedHandleResult {
    if (this.inputPorts.length === 0) {
      return {
        handle: null,
        error: `${this.title} does not accept incoming connections.`,
      };
    }

    const isTextSource = sourceOp === 'text';

    if (isTextSource) {
      const textPort = this.inputPorts.find((port) => port.dataType === 'text');
      if (!textPort) {
        return {
          handle: null,
          error: `${this.title} does not accept a Text Prompt input.`,
        };
      }
      if (rawHandle && rawHandle !== textPort.id) {
        return {
          handle: null,
          error: 'Text Prompt nodes can only connect to the "text" input.',
        };
      }
      return { handle: textPort.id };
    }

    if (rawHandle === 'text') {
      return {
        handle: null,
        error: 'Only Text Prompt nodes can connect to the "text" input.',
      };
    }

    if (rawHandle) {
      const exact = this.inputPorts.find((port) => port.id === rawHandle);
      if (exact && exact.dataType !== 'text') {
        return { handle: exact.id };
      }
      if (exact && exact.dataType === 'text') {
        return {
          handle: null,
          error: 'Only Text Prompt nodes can connect to the "text" input.',
        };
      }
    }

    const fallbackImagePort = this.inputPorts.find((port) => port.dataType !== 'text');
    if (!fallbackImagePort) {
      return { handle: null, error: `No compatible input on ${this.title}.` };
    }
    return { handle: fallbackImagePort.id };
  }

  canAcceptConnection(sourceOp: NodeOperation, targetHandle?: string | null): boolean {
    return this.resolveConnectTargetHandle(targetHandle, sourceOp).handle !== null;
  }
}
