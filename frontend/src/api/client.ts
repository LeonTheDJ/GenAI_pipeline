import type {
  AdvancedParametersInput,
  AspectRatio,
  BudgetSummary,
  GenerationResponse,
  KeyStatusResponse,
  ModelDescriptor,
  NodeOperation,
  NodePosition,
  SessionGraph,
  SessionSummary,
  UnifiedGenerationRequest,
} from '../types/studio';

const API_BASE = '';
const CUSTOM_KEY_STORAGE_KEY = 'genai_studio_custom_fal_key';

export function normalizeFalKey(raw: string): string {
  let cleaned = raw.trim();
  if (cleaned.toUpperCase().startsWith('FAL_KEY=')) {
    cleaned = cleaned.slice('FAL_KEY='.length).trim();
  }
  if (
    cleaned.length >= 2 &&
    ((cleaned.startsWith('"') && cleaned.endsWith('"')) ||
      (cleaned.startsWith("'") && cleaned.endsWith("'")))
  ) {
    cleaned = cleaned.slice(1, -1).trim();
  }
  const lower = cleaned.toLowerCase();
  if (lower.startsWith('key ')) {
    cleaned = cleaned.slice(4).trim();
  } else if (lower.startsWith('bearer ')) {
    cleaned = cleaned.slice(7).trim();
  }
  if (
    cleaned.length >= 2 &&
    ((cleaned.startsWith('"') && cleaned.endsWith('"')) ||
      (cleaned.startsWith("'") && cleaned.endsWith("'")))
  ) {
    cleaned = cleaned.slice(1, -1).trim();
  }
  return cleaned;
}

export function getStoredCustomKey(): string {
  try {
    return normalizeFalKey(sessionStorage.getItem(CUSTOM_KEY_STORAGE_KEY) ?? '');
  } catch {
    return '';
  }
}

export function setStoredCustomKey(key: string): void {
  try {
    const trimmed = normalizeFalKey(key);
    if (trimmed) {
      sessionStorage.setItem(CUSTOM_KEY_STORAGE_KEY, trimmed);
    } else {
      sessionStorage.removeItem(CUSTOM_KEY_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota errors
  }
}

function buildHeaders(includeJson = true, explicitKey?: string): HeadersInit {
  const headers: Record<string, string> = {};
  if (includeJson) {
    headers['Content-Type'] = 'application/json';
  }
  const activeKey = normalizeFalKey(
    explicitKey !== undefined ? explicitKey : getStoredCustomKey(),
  );
  if (activeKey) {
    headers['X-Fal-Key'] = activeKey;
  }
  return headers;
}

const DEFAULT_TIMEOUT_MS = 10_000;
const GENERATION_TIMEOUT_MS = 180_000;

async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = DEFAULT_TIMEOUT_MS,
): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error(
        'Backend request timed out. Check that the backend server on port 8000 is running and responsive.',
      );
    }
    throw err;
  } finally {
    window.clearTimeout(timer);
  }
}

async function handleResponse<T>(resp: Response): Promise<T> {
  if (!resp.ok) {
    let detail = `Request failed (${resp.status})`;
    try {
      const body = (await resp.json()) as { detail?: string };
      if (body?.detail) {
        detail = typeof body.detail === 'string' ? body.detail : JSON.stringify(body.detail);
      }
    } catch {
      // fallback to status text
    }
    throw new Error(detail);
  }
  return (await resp.json()) as T;
}

export const studioApi = {
  getConfig: async (): Promise<KeyStatusResponse> => {
    const resp = await fetchWithTimeout(`${API_BASE}/api/config`, {
      headers: buildHeaders(false),
    });
    return handleResponse<KeyStatusResponse>(resp);
  },

  getBudget: async (): Promise<BudgetSummary> => {
    const resp = await fetchWithTimeout(`${API_BASE}/api/budget`, {
      headers: buildHeaders(false),
    });
    return handleResponse<BudgetSummary>(resp);
  },

  verifyKey: async (apiKey: string): Promise<KeyStatusResponse> => {
    const resp = await fetchWithTimeout(
      `${API_BASE}/api/settings/verify-key`,
      {
        method: 'POST',
        headers: buildHeaders(true, apiKey),
        body: JSON.stringify({ api_key: apiKey || null }),
      },
      30_000,
    );
    return handleResponse<KeyStatusResponse>(resp);
  },

  listModels: async (): Promise<ModelDescriptor[]> => {
    const resp = await fetchWithTimeout(`${API_BASE}/api/models`, {
      headers: buildHeaders(false),
    });
    return handleResponse<ModelDescriptor[]>(resp);
  },

  listSessions: async (): Promise<SessionSummary[]> => {
    const resp = await fetchWithTimeout(`${API_BASE}/api/sessions`, {
      headers: buildHeaders(false),
    });
    return handleResponse<SessionSummary[]>(resp);
  },

  createSession: async (name: string): Promise<SessionGraph> => {
    const resp = await fetchWithTimeout(`${API_BASE}/api/sessions`, {
      method: 'POST',
      headers: buildHeaders(true),
      body: JSON.stringify({ name }),
    });
    return handleResponse<SessionGraph>(resp);
  },

  deleteSession: async (sessionId: string): Promise<{ deleted: boolean }> => {
    const resp = await fetchWithTimeout(`${API_BASE}/api/sessions/${sessionId}`, {
      method: 'DELETE',
      headers: buildHeaders(false),
    });
    return handleResponse<{ deleted: boolean }>(resp);
  },

  getSession: async (sessionId: string): Promise<SessionGraph> => {
    const resp = await fetchWithTimeout(`${API_BASE}/api/sessions/${sessionId}`, {
      headers: buildHeaders(false),
    });
    return handleResponse<SessionGraph>(resp);
  },

  patchSession: async (
    sessionId: string,
    payload: {
      name?: string;
      selected_node_id?: string | null;
      node_positions?: Record<string, NodePosition>;
    },
  ): Promise<SessionGraph> => {
    const resp = await fetchWithTimeout(`${API_BASE}/api/sessions/${sessionId}`, {
      method: 'PATCH',
      headers: buildHeaders(true),
      body: JSON.stringify(payload),
    });
    return handleResponse<SessionGraph>(resp);
  },

  restoreSession: async (
    sessionId: string,
    payload: Pick<SessionGraph, 'nodes' | 'edges' | 'selected_node_id'>,
  ): Promise<SessionGraph> => {
    const resp = await fetchWithTimeout(`${API_BASE}/api/sessions/${sessionId}/restore`, {
      method: 'PUT',
      headers: buildHeaders(true),
      body: JSON.stringify(payload),
    });
    return handleResponse<SessionGraph>(resp);
  },

  createDraftNode: async (
    sessionId: string,
    payload: {
      parent_node_id?: string | null;
      source_handle?: string | null;
      target_handle?: string | null;
      model_id?: string;
      operation: NodeOperation;
      prompt?: string;
      aspect_ratio?: AspectRatio;
      source_image_url?: string | null;
      mask_url?: string | null;
      parameters?: AdvancedParametersInput;
      tool_params?: Record<string, unknown>;
      baked_image_data_url?: string | null;
      position?: NodePosition | null;
    },
  ): Promise<GenerationResponse> => {
    const resp = await fetchWithTimeout(
      `${API_BASE}/api/sessions/${sessionId}/nodes`,
      {
        method: 'POST',
        headers: buildHeaders(true),
        body: JSON.stringify(payload),
      },
      30_000,
    );
    return handleResponse<GenerationResponse>(resp);
  },

  updateNode: async (
    sessionId: string,
    nodeId: string,
    payload: {
      label?: string;
      is_favorite?: boolean;
      model_id?: string;
      operation?: NodeOperation;
      prompt?: string;
      aspect_ratio?: AspectRatio;
      source_image_url?: string | null;
      mask_url?: string | null;
      parameters?: AdvancedParametersInput;
      tool_params?: Record<string, unknown>;
      baked_image_data_url?: string | null;
      position?: NodePosition;
    },
  ): Promise<GenerationResponse> => {
    const resp = await fetchWithTimeout(
      `${API_BASE}/api/sessions/${sessionId}/nodes/${nodeId}`,
      {
        method: 'PATCH',
        headers: buildHeaders(true),
        body: JSON.stringify(payload),
      },
      30_000,
    );
    return handleResponse<GenerationResponse>(resp);
  },

  deleteNode: async (sessionId: string, nodeId: string): Promise<SessionGraph> => {
    const resp = await fetchWithTimeout(`${API_BASE}/api/sessions/${sessionId}/nodes/${nodeId}`, {
      method: 'DELETE',
      headers: buildHeaders(false),
    });
    return handleResponse<SessionGraph>(resp);
  },

  connectEdge: async (
    sessionId: string,
    payload: {
      source: string;
      target: string;
      source_handle?: string | null;
      target_handle?: string | null;
      operation?: string;
    },
  ): Promise<SessionGraph> => {
    const resp = await fetchWithTimeout(`${API_BASE}/api/sessions/${sessionId}/edges`, {
      method: 'POST',
      headers: buildHeaders(true),
      body: JSON.stringify(payload),
    });
    return handleResponse<SessionGraph>(resp);
  },

  disconnectEdge: async (sessionId: string, edgeId: string): Promise<SessionGraph> => {
    const resp = await fetchWithTimeout(`${API_BASE}/api/sessions/${sessionId}/edges/${edgeId}`, {
      method: 'DELETE',
      headers: buildHeaders(false),
    });
    return handleResponse<SessionGraph>(resp);
  },

  removeBackground: async (
    sessionId: string,
    sourceNodeId: string,
    nodeId?: string | null,
    position?: NodePosition | null,
    modelId?: string,
  ): Promise<GenerationResponse> => {
    const resp = await fetchWithTimeout(
      `${API_BASE}/api/tools/remove-background`,
      {
        method: 'POST',
        headers: buildHeaders(true),
        body: JSON.stringify({
          session_id: sessionId,
          source_node_id: sourceNodeId,
          node_id: nodeId ?? null,
          model_id: modelId ?? 'fal-ai/birefnet',
          position: position ?? null,
        }),
      },
      GENERATION_TIMEOUT_MS,
    );
    return handleResponse<GenerationResponse>(resp);
  },

  upscaleImage: async (
    sessionId: string,
    sourceNodeId: string,
    targetWidth: number,
    targetHeight: number,
    nodeId?: string | null,
    position?: NodePosition | null,
    modelId?: string,
  ): Promise<GenerationResponse> => {
    const resp = await fetchWithTimeout(
      `${API_BASE}/api/tools/upscale`,
      {
        method: 'POST',
        headers: buildHeaders(true),
        body: JSON.stringify({
          session_id: sessionId,
          source_node_id: sourceNodeId,
          node_id: nodeId ?? null,
          model_id: modelId ?? 'fal-ai/esrgan',
          target_width: targetWidth,
          target_height: targetHeight,
          position: position ?? null,
        }),
      },
      GENERATION_TIMEOUT_MS,
    );
    return handleResponse<GenerationResponse>(resp);
  },

  uploadReference: async (file: File, sessionId?: string | null): Promise<GenerationResponse> => {
    const formData = new FormData();
    formData.append('file', file);
    if (sessionId) {
      formData.append('session_id', sessionId);
    }
    const resp = await fetchWithTimeout(
      `${API_BASE}/api/uploads`,
      {
        method: 'POST',
        headers: buildHeaders(false),
        body: formData,
      },
      30_000,
    );
    return handleResponse<GenerationResponse>(resp);
  },

  generate: async (req: UnifiedGenerationRequest): Promise<GenerationResponse> => {
    const resp = await fetchWithTimeout(
      `${API_BASE}/api/generate`,
      {
        method: 'POST',
        headers: buildHeaders(true),
        body: JSON.stringify(req),
      },
      GENERATION_TIMEOUT_MS,
    );
    return handleResponse<GenerationResponse>(resp);
  },
};
