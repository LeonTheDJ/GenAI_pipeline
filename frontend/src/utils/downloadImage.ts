import type { MouseEvent } from 'react';

interface PyWebviewApi {
  save_image_to_downloads?: (
    source: string,
    filename: string,
  ) => Promise<{ saved_path: string; filename: string }>;
}

declare global {
  interface Window {
    pywebview?: {
      api?: PyWebviewApi;
    };
  }
}

async function blobUrlToDataUrl(blobUrl: string): Promise<string> {
  const response = await fetch(blobUrl);
  const blob = await response.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('Failed to read blob for download'));
    reader.readAsDataURL(blob);
  });
}

function showDesktopSavedToast(filename: string): void {
  const toast = document.createElement('div');
  toast.textContent = `Saved to Downloads: ${filename}`;
  toast.className =
    'fixed bottom-5 right-5 z-[9999] rounded-lg bg-brand-ink px-4 py-2 text-xs font-semibold text-white shadow-lg transition-opacity';
  document.body.appendChild(toast);
  window.setTimeout(() => {
    toast.style.opacity = '0';
    window.setTimeout(() => toast.remove(), 250);
  }, 2400);
}

export function isDesktopWebview(): boolean {
  return Boolean(window.pywebview?.api?.save_image_to_downloads);
}

export async function triggerImageDownload(
  event: MouseEvent<HTMLAnchorElement>,
  source: string,
  filename: string,
): Promise<void> {
  const api = window.pywebview?.api;
  if (!api?.save_image_to_downloads) {
    return;
  }
  event.preventDefault();
  const payload = source.startsWith('blob:') ? await blobUrlToDataUrl(source) : source;
  const result = await api.save_image_to_downloads(payload, filename);
  if (result?.filename) {
    showDesktopSavedToast(result.filename);
  }
}
