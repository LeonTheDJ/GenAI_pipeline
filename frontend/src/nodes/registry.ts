import { createElement, memo, type ComponentType } from 'react';
import type { Node, NodeProps, NodeTypes } from '@xyflow/react';
import type { NodeOperation } from '../types/studio';
import { BaseCanvasNode, type CanvasNodeViewProps } from './baseNode';
import { AddTextStyledNodeDefinition } from './definitions/AddTextStyledNode';
import { BaseGenerationNodeDefinition } from './definitions/BaseGenerationNode';
import { BlendImagesNodeDefinition } from './definitions/BlendImagesNode';
import { BlurNodeDefinition } from './definitions/BlurNode';
import { ColorCorrectNodeDefinition } from './definitions/ColorCorrectNode';
import { LoadImageNodeDefinition } from './definitions/LoadImageNode';
import { RefineImageNodeDefinition } from './definitions/RefineImageNode';
import { RemoveBgNodeDefinition } from './definitions/RemoveBgNode';
import { TextPromptNodeDefinition } from './definitions/TextPromptNode';
import { TransformNodeDefinition } from './definitions/TransformNode';
import { UpscaleImageNodeDefinition } from './definitions/UpscaleImage';

export type CanvasFlowNode = Node<CanvasNodeViewProps, string>;

const ALL_NODE_DEFINITIONS: readonly BaseCanvasNode[] = [
  new BaseGenerationNodeDefinition(),
  new RefineImageNodeDefinition(),
  new LoadImageNodeDefinition(),
  new TextPromptNodeDefinition(),
  new RemoveBgNodeDefinition(),
  new UpscaleImageNodeDefinition(),
  new ColorCorrectNodeDefinition(),
  new BlurNodeDefinition(),
  new AddTextStyledNodeDefinition(),
  new TransformNodeDefinition(),
  new BlendImagesNodeDefinition(),
];

const NODE_DEFINITION_MAP = new Map<NodeOperation, BaseCanvasNode>(
  ALL_NODE_DEFINITIONS.map((def) => [def.operation, def]),
);

const FALLBACK_DEFINITION = NODE_DEFINITION_MAP.get('generate')!;

export function resolveFlowNodeType(operation: NodeOperation): NodeOperation {
  // Normalize legacy 'variation' to 'edit' so switching Quality/Model never swaps React Flow node types
  if (operation === 'variation') {
    return 'edit';
  }
  return operation;
}

export function getNodeDefinition(operation: NodeOperation): BaseCanvasNode {
  return NODE_DEFINITION_MAP.get(resolveFlowNodeType(operation)) ?? FALLBACK_DEFINITION;
}

export const CANVAS_PALETTE_NODES: readonly BaseCanvasNode[] = ALL_NODE_DEFINITIONS.filter(
  (def) => def.showInCanvasPalette,
);

export const STUDIO_TOOL_NODES: readonly BaseCanvasNode[] = ALL_NODE_DEFINITIONS.filter(
  (def) => def.isStudioTool,
);

function createFlowNodeAdapter(
  ViewComponent: ComponentType<CanvasNodeViewProps>,
): ComponentType<NodeProps<CanvasFlowNode>> {
  function FlowNodeWrapper({ data }: NodeProps<CanvasFlowNode>) {
    return createElement(ViewComponent, {
      record: data.record,
      isSelected: data.isSelected,
    });
  }
  return memo(
    FlowNodeWrapper,
    (prev, next) =>
      prev.data.record === next.data.record &&
      prev.data.isSelected === next.data.isSelected &&
      prev.selected === next.selected,
  );
}

// Module-scope nodeTypes map per skills/react-flow-canvas/SKILL.md so inputs never remount
export const CANVAS_NODE_TYPES: NodeTypes = Object.fromEntries(
  ALL_NODE_DEFINITIONS.map((def) => [def.operation, createFlowNodeAdapter(def.Component)]),
);
