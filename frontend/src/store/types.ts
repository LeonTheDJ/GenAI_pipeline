import type { StateCreator } from 'zustand';
import type {
  AdvancedParametersInput,
  AspectRatio,
  BudgetSummary,
  GenerationNode,
  KeyStatusResponse,
  ModelDescriptor,
  NodeOperation,
  NodePosition,
  OperationMode,
  SessionGraph,
  SessionSummary,
  StudioToolPanel,
  ViewMode,
} from '../types/studio';

export interface ComposerState {
  prompt: string;
  modelId: string;
  operation: OperationMode;
  aspectRatio: AspectRatio;
  parentNodeId: string | null;
  parameters: AdvancedParametersInput;
}

export type ModularOperation = Extract<
  NodeOperation,
  'text' | 'add_text_styled' | 'color_correct' | 'blur' | 'transform' | 'remove_bg' | 'upscale' | 'blend'
>;

export interface AddModularNodeOptions {
  parentNodeId?: string | null;
  sourceHandle?: string | null;
  targetHandle?: string | null;
  prompt?: string;
  toolParams?: Record<string, unknown>;
  bakedImageDataUrl?: string | null;
  position?: NodePosition | null;
}

export type UpdatableNodePatch = Partial<
  Pick<
    GenerationNode,
    | 'label'
    | 'is_favorite'
    | 'prompt'
    | 'model_id'
    | 'operation'
    | 'aspect_ratio'
    | 'parameters'
    | 'tool_params'
    | 'image_url'
  >
>;

export interface WorkspaceSlice {
  initialized: boolean;
  loadingInit: boolean;
  isRefreshingUi: boolean;
  uiRefreshNonce: number;
  isGenerating: boolean;
  generatingNodeIds: string[];
  errorBanner: string | null;

  viewMode: ViewMode;
  activeStudioTool: StudioToolPanel;
  studioToolForceNew: boolean;
  keyStatus: KeyStatusResponse | null;
  budget: BudgetSummary | null;
  customApiKey: string;
  isApiKeyModalOpen: boolean;
  isCompareModalOpen: boolean;
  compareNodeIds: string[];
  previewModalImage: { src: string; title?: string } | null;
  pendingDeleteNodeId: string | null;

  initialize: () => Promise<void>;
  refreshWorkspace: () => Promise<void>;
  refreshKeyStatus: () => Promise<void>;
  refreshBudget: () => Promise<void>;
  saveCustomApiKey: (key: string) => Promise<void>;
  setViewMode: (mode: ViewMode) => void;
  setActiveStudioTool: (tool: StudioToolPanel, forceNew?: boolean) => void;
  setApiKeyModalOpen: (open: boolean) => void;
  setCompareModalOpen: (open: boolean) => void;
  toggleCompareNode: (nodeId: string) => void;
  setPreviewModalImage: (preview: { src: string; title?: string } | null) => void;
  setPendingDeleteNodeId: (nodeId: string | null) => void;
  clearError: () => void;
}

export interface SessionSlice {
  models: ModelDescriptor[];
  sessions: SessionSummary[];
  activeSession: SessionGraph | null;

  selectSession: (sessionId: string) => Promise<void>;
  createNewSession: (name: string) => Promise<void>;
  selectNode: (nodeId: string | null) => void;
}

export interface ComposerSlice {
  composer: ComposerState;

  updateComposer: (patch: Partial<ComposerState>) => void;
  prepareIterationFromNode: (
    parentNode: GenerationNode,
    mode: 'edit' | 'variation' | 'restyle',
  ) => void;
  clearParentIteration: () => void;
  submitStudioGeneration: () => Promise<void>;
  uploadReferenceFile: (file: File) => Promise<void>;
}

export interface CanvasGraphSlice {
  addCanvasDraftNode: (parentNodeId?: string | null, presetMode?: OperationMode) => Promise<void>;
  addModularNode: (
    operation: ModularOperation,
    opts?: AddModularNodeOptions,
  ) => Promise<GenerationNode | null>;
  connectCanvasEdge: (
    sourceId: string,
    targetId: string,
    sourceHandle?: string | null,
    targetHandle?: string | null,
  ) => Promise<void>;
  disconnectCanvasEdge: (edgeId: string) => Promise<void>;
  updateToolNodeParams: (
    nodeId: string,
    toolParams: Record<string, unknown>,
    bakedImageDataUrl?: string | null,
  ) => Promise<void>;
  updateLocalNodeData: (nodeId: string, patch: UpdatableNodePatch) => void;
  persistNodePatch: (nodeId: string) => Promise<void>;
  updateNodePositionLocal: (nodeId: string, position: NodePosition) => void;
  persistNodePositions: (positions: Record<string, NodePosition>) => Promise<void>;
  autoLayoutCanvas: (
    measuredDimensions?: Record<string, { width: number; height: number }>,
  ) => Promise<void>;
  deleteCanvasNode: (nodeId: string) => Promise<void>;
  deleteCanvasNodes: (nodeIds: string[]) => Promise<void>;
}

export interface NodeExecutionSlice {
  runRemoveBackground: (
    sourceNodeId: string,
    existingNodeId?: string | null,
    modelId?: string,
  ) => Promise<GenerationNode | null>;
  runUpscaleImage: (
    sourceNodeId: string,
    targetWidth: number,
    targetHeight: number,
    existingNodeId?: string | null,
    modelId?: string,
  ) => Promise<GenerationNode | null>;
  runCanvasNode: (nodeId: string) => Promise<void>;
}

export interface HistorySlice {
  historyPast: SessionGraph[];
  historyFuture: SessionGraph[];
  pendingEditSnapshot: SessionGraph | null;
  isRestoringHistory: boolean;

  capturePendingEditSnapshot: () => void;
  recordHistorySnapshot: (snapshot?: SessionGraph | null) => void;
  undo: () => Promise<void>;
  redo: () => Promise<void>;
  clearHistory: () => void;
}

export type StudioStore = WorkspaceSlice &
  SessionSlice &
  ComposerSlice &
  CanvasGraphSlice &
  NodeExecutionSlice &
  HistorySlice;

export type StudioSliceCreator<T> = StateCreator<StudioStore, [], [], T>;
