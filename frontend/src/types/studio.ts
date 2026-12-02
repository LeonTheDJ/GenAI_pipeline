export type CostTier = 'budget' | 'studio';
export type OperationMode = 'generate' | 'edit' | 'variation';
export type NodeOperation =
  | OperationMode
  | 'upload'
  | 'text'
  | 'add_text_styled'
  | 'color_correct'
  | 'blur'
  | 'transform'
  | 'remove_bg'
  | 'upscale'
  | 'blend';
export type AspectRatio = '1:1' | '4:5' | '16:9' | '9:16' | '4:3' | '3:4';
export type ViewMode = 'studio' | 'canvas';

export const OPERATION_TITLES: Record<NodeOperation, string> = {
  generate: 'Base Generation',
  edit: 'Instructional Edit',
  variation: 'Style Variation',
  upload: 'Load Image',
  text: 'Text Prompt',
  add_text_styled: 'Add Text Styled',
  color_correct: 'Color Correct',
  blur: 'Blur',
  transform: 'Transform',
  remove_bg: 'Remove Background',
  upscale: 'Upscale Image',
  blend: 'Blend Images',
};

export type RefineQuality = 'low' | 'medium' | 'high';
export type BaseQuality = 'low' | 'medium' | 'high';

export const REFINE_QUALITY_MODELS: Record<RefineQuality, string> = {
  low: 'flux-2-turbo-edit',
  medium: 'flux-2-pro-edit',
  high: 'nano-banana-pro-edit',
};

export const BASE_QUALITY_MODELS: Record<BaseQuality, string> = {
  low: 'sana',
  medium: 'flux-schnell',
  high: 'nano-banana-pro',
};

export function resolveQualitySelection(modelId: string): RefineQuality | 'custom' {
  if (modelId === 'flux-2-turbo-edit') return 'low';
  if (modelId === 'flux-2-pro-edit') return 'medium';
  if (modelId === 'nano-banana-pro-edit') return 'high';
  return 'custom';
}

export function resolveBaseQualitySelection(modelId: string): BaseQuality | 'custom' {
  if (modelId === 'sana') return 'low';
  if (modelId === 'flux-schnell') return 'medium';
  if (modelId === 'nano-banana-pro') return 'high';
  return 'custom';
}

export function formatDefaultStepDescription(node: {
  step_index: number;
  operation: NodeOperation;
}): string {
  return `Step ${node.step_index} • ${OPERATION_TITLES[node.operation] ?? 'Generation'}`;
}
export type StudioToolPanel =
  | 'none'
  | 'remove_bg'
  | 'upscale'
  | 'color_correct'
  | 'blur'
  | 'add_text_styled'
  | 'transform'
  | 'blend';

export type RemoveBgModelId =
  | 'fal-ai/birefnet'
  | 'fal-ai/birefnet/v2'
  | 'fal-ai/bria/background/remove';

interface RemoveBgModelSpec {
  id: RemoveBgModelId;
  name: string;
  costLabel: string;
  optionLabel: string;
  displayLabel: string;
}

export const DEFAULT_REMOVE_BG_MODEL: RemoveBgModelId = 'fal-ai/birefnet';

export const REMOVE_BG_MODELS: readonly RemoveBgModelSpec[] = [
  {
    id: 'fal-ai/birefnet',
    name: 'BiRefNet (Fast)',
    costLabel: '~0.001€',
    optionLabel: 'BiRefNet Fast (~0.001€)',
    displayLabel: 'BiRefNet (Fast) • ~0.001€',
  },
  {
    id: 'fal-ai/birefnet/v2',
    name: 'BiRefNet v2 (Fine Edges)',
    costLabel: '~0.002€',
    optionLabel: 'BiRefNet v2 Fine Edges (~0.002€)',
    displayLabel: 'BiRefNet v2 (Fine Edges) • ~0.002€',
  },
  {
    id: 'fal-ai/bria/background/remove',
    name: 'Bria Commercial Cutout',
    costLabel: '~0.018€',
    optionLabel: 'Bria Commercial (~0.018€)',
    displayLabel: 'Bria Commercial Cutout • ~0.018€',
  },
];

export function resolveRemoveBgModel(rawModelId?: string | null): RemoveBgModelId {
  const matched = REMOVE_BG_MODELS.find((m) => m.id === rawModelId);
  return matched ? matched.id : DEFAULT_REMOVE_BG_MODEL;
}

export type UpscaleModelId =
  | 'fal-ai/esrgan'
  | 'fal-ai/aura-sr'
  | 'fal-ai/seedvr/upscale/image'
  | 'fal-ai/clarity-upscaler';

export type UpscaleQuality = 'medium' | 'high';
export type UpscalePreset = '2k' | '4k' | 'custom';

export const UPSCALE_QUALITY_MODELS: Record<UpscaleQuality, UpscaleModelId> = {
  medium: 'fal-ai/esrgan',
  high: 'fal-ai/seedvr/upscale/image',
};

interface UpscaleModelSpec {
  id: UpscaleModelId;
  name: string;
  costLabel: string;
  shortLabel: string;
}

export const UPSCALE_MODELS: readonly UpscaleModelSpec[] = [
  {
    id: 'fal-ai/esrgan',
    name: 'Real-ESRGAN (Medium)',
    costLabel: '~0.002€',
    shortLabel: 'Real-ESRGAN (~0.002€)',
  },
  {
    id: 'fal-ai/aura-sr',
    name: 'AuraSR v2 (Fast 4x)',
    costLabel: '~0.004€',
    shortLabel: 'AuraSR v2 (~0.004€)',
  },
  {
    id: 'fal-ai/seedvr/upscale/image',
    name: 'SeedVR2 (High)',
    costLabel: '~0.015€',
    shortLabel: 'SeedVR2 (~0.015€)',
  },
  {
    id: 'fal-ai/clarity-upscaler',
    name: 'Clarity Upscaler (Creative)',
    costLabel: '~0.030€',
    shortLabel: 'Clarity Upscaler (~0.030€)',
  },
];

export function resolveUpscaleQuality(modelId: string): UpscaleQuality | 'custom' {
  if (modelId === UPSCALE_QUALITY_MODELS.medium) return 'medium';
  if (modelId === UPSCALE_QUALITY_MODELS.high) return 'high';
  return 'custom';
}

export function resolveUpscaleModel(rawModelId?: string | null): UpscaleModelId {
  const matched = UPSCALE_MODELS.find((m) => m.id === rawModelId);
  return matched ? matched.id : UPSCALE_QUALITY_MODELS.medium;
}

export interface BlurParams {
  radius: number;      // 0 to 50 px
  invertMask: boolean;
}

export interface AddTextStyledParams {
  text: string;
  color: string;
  fontFamily: 'Archivo Variable, sans-serif' | 'sans-serif' | 'Georgia, serif' | 'Courier New, monospace' | 'Impact, sans-serif';
  fontWeight: '400' | '500' | '600' | '700' | '800';
  bold: boolean;
  italic: boolean;
  align: 'left' | 'center' | 'right';
  scale: number;       // 0.2 to 4.0
  positionX: number;   // -50 to 50 (%)
  positionY: number;   // -50 to 50 (%)
  backgroundEnabled: boolean;
  backgroundColor: string;
  backgroundOpacity: number; // 0 to 100 (%)
  backgroundPadding: number; // 0 to 80 (px at 1024px reference width)
}

export interface ColorCorrectParams {
  hue: number;        // -180 to 180
  saturation: number; // 0 to 200 (%)
  brightness: number; // 0 to 200 (%)
  contrast: number;   // 0 to 200 (%)
}

export interface TransformParams {
  x: number;
  y: number;
  scale: number;
  rotation: number;
  flipH: boolean;
  flipV: boolean;
  fitMode: 'contain' | 'cover' | 'custom';
}

export interface BlendParams {
  blendMode: 'normal' | 'multiply' | 'screen' | 'overlay';
  opacity: number;     // 0 to 100 (%)
  scale: number;       // 0.1 to 3.0
  x: number;           // -100 to 100 (% offset)
  y: number;           // -100 to 100 (% offset)
  rotation: number;    // -180 to 180 (deg)
  flipH: boolean;
  flipV: boolean;
  invertMask?: boolean;
}

interface ParameterOption {
  value: string;
  label: string;
}

export interface AdvancedParameterSpec {
  key:
    | 'seed'
    | 'guidance_scale'
    | 'strength'
    | 'num_inference_steps'
    | 'style_preset'
    | 'negative_prompt';
  label: string;
  param_type: 'number' | 'slider' | 'select' | 'text';
  min_val?: number | null;
  max_val?: number | null;
  step?: number | null;
  default?: number | string | null;
  options: ParameterOption[];
  description: string;
}

export interface ModelDescriptor {
  id: string;
  name: string;
  provider: string;
  fal_endpoint: string;
  tagline: string;
  description: string;
  cost_tier: CostTier;
  estimated_cost_eur: number;
  cost_label: string;
  supported_operations: OperationMode[];
  requires_source_image: boolean;
  supported_aspect_ratios: AspectRatio[];
  aspect_ratio_fallbacks: Record<string, AspectRatio>;
  advanced_parameters: AdvancedParameterSpec[];
  marketing_badges: string[];
}

export interface AdvancedParametersInput {
  seed?: number | null;
  guidance_scale?: number | null;
  strength?: number | null;
  num_inference_steps?: number | null;
  style_preset?: string | null;
  negative_prompt?: string | null;
}

export interface NodePosition {
  x: number;
  y: number;
}

export interface GenerationNode {
  id: string;
  session_id: string;
  parent_node_id?: string | null;
  step_index: number;
  label: string;
  is_favorite?: boolean;
  operation: NodeOperation;
  status: 'draft' | 'running' | 'completed' | 'error';
  model_id: string;
  model_name: string;
  provider: string;
  cost_tier: CostTier;
  estimated_cost_eur: number;
  prompt: string;
  aspect_ratio: string;
  effective_aspect_ratio: string;
  aspect_ratio_note?: string | null;
  source_image_url?: string | null;
  image_url?: string | null;
  mask_url?: string | null;
  remote_image_url?: string | null;
  width?: number | null;
  height?: number | null;
  seed?: number | null;
  parameters: AdvancedParametersInput;
  tool_params: Record<string, unknown>;
  normalized_fal_arguments: Record<string, unknown>;
  duration_ms?: number | null;
  created_at: string;
  position?: NodePosition | null;
  error_message?: string | null;
}

export interface LineageEdge {
  id: string;
  source: string;
  target: string;
  source_handle?: string | null;
  target_handle?: string | null;
  operation: string;
}

export interface SessionGraph {
  id: string;
  name: string;
  created_at: string;
  updated_at: string;
  nodes: GenerationNode[];
  edges: LineageEdge[];
  selected_node_id?: string | null;
}

export interface SessionSummary {
  id: string;
  name: string;
  created_at: string;
  updated_at: string;
  node_count: number;
  preview_image_url?: string | null;
}

export interface KeyStatusResponse {
  configured: boolean;
  source: 'ui_override' | 'env' | 'missing';
  masked_preview?: string | null;
  video_endpoints_blocked: boolean;
}

export function formatKeyStatusPillLabel(keyStatus: KeyStatusResponse | null): string {
  if (!keyStatus?.configured) {
    return 'Configure API Key';
  }
  if (keyStatus.source === 'ui_override') {
    return 'API Key Ready (Custom)';
  }
  return 'API Key Configured';
}

export function formatKeyStatusDetailLabel(keyStatus: KeyStatusResponse | null): string {
  if (!keyStatus?.configured) {
    return 'No API Key Configured';
  }
  const preview = keyStatus.masked_preview ?? '';
  if (keyStatus.source === 'ui_override') {
    return `Custom UI Override (${preview})`;
  }
  return `Default .env Key (${preview})`;
}

export interface UnifiedGenerationRequest {
  session_id?: string | null;
  node_id?: string | null;
  parent_node_id?: string | null;
  model_id: string;
  operation: OperationMode;
  prompt: string;
  aspect_ratio: AspectRatio;
  source_image_url?: string | null;
  parameters?: AdvancedParametersInput;
  position?: NodePosition | null;
}

export interface GenerationResponse {
  node: GenerationNode;
  session: SessionGraph;
}


interface CostLedgerEntry {
  timestamp: string;
  session_id: string;
  node_id: string;
  model_id: string;
  model_name: string;
  cost_tier: string;
  estimated_cost_eur: number;
  duration_ms?: number | null;
  aspect_ratio?: string | null;
}

export interface BudgetSummary {
  budget_cap_eur: number;
  total_spend_eur: number;
  remaining_budget_eur: number;
  total_generations: number;
  by_model: Record<
    string,
    {
      name: string;
      count: number;
      total_cost_eur: number;
      cost_tier: string;
    }
  >;
  by_tier: Record<string, number>;
  recent_entries: CostLedgerEntry[];
}
