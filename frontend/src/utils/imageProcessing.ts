import type { BlendParams, ColorCorrectParams, TransformParams } from '../types/studio';

export const DEFAULT_COLOR_CORRECT: ColorCorrectParams = {
  hue: 0,
  saturation: 100,
  brightness: 100,
  contrast: 100,
};

export const DEFAULT_TRANSFORM: TransformParams = {
  x: 0,
  y: 0,
  scale: 1,
  rotation: 0,
  flipH: false,
  flipV: false,
  fitMode: 'contain',
};

export const DEFAULT_BLEND: BlendParams = {
  blendMode: 'normal',
  opacity: 100,
};

const imageCache = new Map<string, HTMLImageElement>();

export function loadImageElement(src: string): Promise<HTMLImageElement> {
  const cached = imageCache.get(src);
  if (cached && cached.complete && cached.naturalWidth > 0) {
    return Promise.resolve(cached);
  }
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      imageCache.set(src, img);
      resolve(img);
    };
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

/**
 * Applies a grayscale mask's Red channel as the alpha channel onto an RGBA ImageData buffer.
 */
function applyRedChannelMask(
  targetCtx: CanvasRenderingContext2D,
  maskImg: HTMLImageElement,
  width: number,
  height: number,
): void {
  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = width;
  maskCanvas.height = height;
  const maskCtx = maskCanvas.getContext('2d');
  if (!maskCtx) return;

  maskCtx.drawImage(maskImg, 0, 0, width, height);
  const maskData = maskCtx.getImageData(0, 0, width, height).data;
  const targetData = targetCtx.getImageData(0, 0, width, height);
  const pixels = targetData.data;

  for (let i = 0; i < pixels.length; i += 4) {
    const maskAlpha = maskData[i] / 255; // Red channel (0..255)
    pixels[i + 3] = Math.round(pixels[i + 3] * maskAlpha);
  }
  targetCtx.putImageData(targetData, 0, 0);
}

export async function renderColorCorrect(
  imageUrl: string,
  params: ColorCorrectParams,
  maskUrl?: string | null,
): Promise<string> {
  const img = await loadImageElement(imageUrl);
  const w = img.naturalWidth || 512;
  const h = img.naturalHeight || 512;

  const baseCanvas = document.createElement('canvas');
  baseCanvas.width = w;
  baseCanvas.height = h;
  const baseCtx = baseCanvas.getContext('2d');
  if (!baseCtx) return imageUrl;

  baseCtx.drawImage(img, 0, 0, w, h);

  const gradedCanvas = document.createElement('canvas');
  gradedCanvas.width = w;
  gradedCanvas.height = h;
  const gradedCtx = gradedCanvas.getContext('2d');
  if (!gradedCtx) return imageUrl;

  gradedCtx.filter = `hue-rotate(${params.hue}deg) saturate(${params.saturation}%) brightness(${params.brightness}%) contrast(${params.contrast}%)`;
  gradedCtx.drawImage(img, 0, 0, w, h);
  gradedCtx.filter = 'none';

  if (maskUrl) {
    try {
      const maskImg = await loadImageElement(maskUrl);
      applyRedChannelMask(gradedCtx, maskImg, w, h);
      baseCtx.drawImage(gradedCanvas, 0, 0);
      return baseCanvas.toDataURL('image/png');
    } catch {
      // Fallback if mask failed to load
    }
  }

  return gradedCanvas.toDataURL('image/png');
}

export async function renderTransform(
  imageUrl: string,
  params: TransformParams,
  canvasWidth = 1024,
  canvasHeight = 1024,
): Promise<string> {
  const img = await loadImageElement(imageUrl);
  const srcW = img.naturalWidth || canvasWidth;
  const srcH = img.naturalHeight || canvasHeight;

  const canvas = document.createElement('canvas');
  canvas.width = canvasWidth;
  canvas.height = canvasHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) return imageUrl;

  ctx.clearRect(0, 0, canvasWidth, canvasHeight);
  ctx.save();

  let baseScale = 1;
  if (params.fitMode === 'contain') {
    baseScale = Math.min(canvasWidth / srcW, canvasHeight / srcH);
  } else if (params.fitMode === 'cover') {
    baseScale = Math.max(canvasWidth / srcW, canvasHeight / srcH);
  }

  const effectiveScale = baseScale * params.scale;

  ctx.translate(canvasWidth / 2 + params.x, canvasHeight / 2 + params.y);
  ctx.rotate((params.rotation * Math.PI) / 180);
  ctx.scale(
    effectiveScale * (params.flipH ? -1 : 1),
    effectiveScale * (params.flipV ? -1 : 1),
  );
  ctx.drawImage(img, -srcW / 2, -srcH / 2, srcW, srcH);
  ctx.restore();

  return canvas.toDataURL('image/png');
}

export async function renderBlendImages(
  baseImageUrl: string,
  layerImageUrl: string,
  params: BlendParams,
  maskUrl?: string | null,
): Promise<string> {
  const baseImg = await loadImageElement(baseImageUrl);
  const layerImg = await loadImageElement(layerImageUrl);

  const w = baseImg.naturalWidth || 1024;
  const h = baseImg.naturalHeight || 1024;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return baseImageUrl;

  ctx.drawImage(baseImg, 0, 0, w, h);

  // Prepare layer canvas (for optional mask extraction via Red channel)
  const layerCanvas = document.createElement('canvas');
  layerCanvas.width = w;
  layerCanvas.height = h;
  const layerCtx = layerCanvas.getContext('2d');
  if (!layerCtx) return baseImageUrl;

  layerCtx.drawImage(layerImg, 0, 0, w, h);

  if (maskUrl) {
    try {
      const maskImg = await loadImageElement(maskUrl);
      applyRedChannelMask(layerCtx, maskImg, w, h);
    } catch {
      // Proceed without mask if mask fails to load
    }
  }

  const compositeOpMap: Record<BlendParams['blendMode'], GlobalCompositeOperation> = {
    normal: 'source-over',
    multiply: 'multiply',
    screen: 'screen',
    overlay: 'overlay',
  };

  ctx.save();
  ctx.globalCompositeOperation = compositeOpMap[params.blendMode] ?? 'source-over';
  ctx.globalAlpha = Math.max(0, Math.min(1, params.opacity / 100));
  ctx.drawImage(layerCanvas, 0, 0);
  ctx.restore();

  return canvas.toDataURL('image/png');
}
