import type {
  AddTextStyledParams,
  BlendParams,
  BlurParams,
  ColorCorrectParams,
  TransformParams,
} from '../types/studio';

export const DEFAULT_COLOR_CORRECT: ColorCorrectParams = {
  hue: 0,
  saturation: 100,
  brightness: 100,
  contrast: 100,
};

export const DEFAULT_BLUR: BlurParams = {
  radius: 8,
  invertMask: false,
};

export const DEFAULT_ADD_TEXT_STYLED: AddTextStyledParams = {
  text: 'FRESH HARVEST',
  color: '#FFFFFF',
  fontFamily: 'Archivo Variable, sans-serif',
  fontWeight: '700',
  bold: false,
  italic: false,
  align: 'center',
  scale: 1.0,
  positionX: 0,
  positionY: 0,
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
  scale: 1,
  x: 0,
  y: 0,
  rotation: 0,
  flipH: false,
  flipV: false,
  invertMask: false,
};

const imageCache = new Map<string, HTMLImageElement>();

export function clearImageCache(): void {
  imageCache.clear();
}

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
 * Multiplies a mask onto an RGBA target canvas's existing alpha channel.
 * Automatically detects whether the mask image uses its own alpha channel (RGBA cutout)
 * or grayscale Red-channel luminance (opaque matte).
 */
function applyRedChannelMask(
  targetCtx: CanvasRenderingContext2D,
  maskImg: HTMLImageElement,
  width: number,
  height: number,
  invert = false,
): void {
  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = width;
  maskCanvas.height = height;
  const maskCtx = maskCanvas.getContext('2d');
  if (!maskCtx) return;

  maskCtx.clearRect(0, 0, width, height);
  maskCtx.drawImage(maskImg, 0, 0, width, height);
  const maskData = maskCtx.getImageData(0, 0, width, height).data;
  const targetData = targetCtx.getImageData(0, 0, width, height);
  const pixels = targetData.data;

  // Detect whether maskImg carries meaningful alpha transparency vs opaque grayscale RGB
  let hasAlphaVariation = false;
  for (let i = 3; i < maskData.length; i += 16) {
    if (maskData[i] < 250) {
      hasAlphaVariation = true;
      break;
    }
  }

  for (let i = 0; i < pixels.length; i += 4) {
    const rawAlpha = hasAlphaVariation ? maskData[i + 3] / 255 : maskData[i] / 255;
    const maskAlpha = invert ? 1 - rawAlpha : rawAlpha;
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
  const safeCanvasWidth =
    Number.isFinite(canvasWidth) && canvasWidth > 0 ? Math.round(canvasWidth) : 1024;
  const safeCanvasHeight =
    Number.isFinite(canvasHeight) && canvasHeight > 0 ? Math.round(canvasHeight) : 1024;
  const scale = Number.isFinite(params.scale) ? params.scale : DEFAULT_TRANSFORM.scale;
  const offsetX = Number.isFinite(params.x) ? params.x : DEFAULT_TRANSFORM.x;
  const offsetY = Number.isFinite(params.y) ? params.y : DEFAULT_TRANSFORM.y;
  const rotation = Number.isFinite(params.rotation) ? params.rotation : DEFAULT_TRANSFORM.rotation;

  const img = await loadImageElement(imageUrl);
  const srcW = img.naturalWidth || safeCanvasWidth;
  const srcH = img.naturalHeight || safeCanvasHeight;

  const canvas = document.createElement('canvas');
  canvas.width = safeCanvasWidth;
  canvas.height = safeCanvasHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) return imageUrl;

  ctx.clearRect(0, 0, safeCanvasWidth, safeCanvasHeight);
  ctx.save();

  let baseScale = 1;
  if (params.fitMode === 'contain') {
    baseScale = Math.min(safeCanvasWidth / srcW, safeCanvasHeight / srcH);
  } else if (params.fitMode === 'cover') {
    baseScale = Math.max(safeCanvasWidth / srcW, safeCanvasHeight / srcH);
  }

  const effectiveScale = baseScale * scale;

  ctx.translate(safeCanvasWidth / 2 + offsetX, safeCanvasHeight / 2 + offsetY);
  ctx.rotate((rotation * Math.PI) / 180);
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
  const srcW = layerImg.naturalWidth || w;
  const srcH = layerImg.naturalHeight || h;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return baseImageUrl;

  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(baseImg, 0, 0, w, h);

  // Render image 2 onto a transparent RGBA buffer with built-in aspect-preserving transform
  const layerCanvas = document.createElement('canvas');
  layerCanvas.width = w;
  layerCanvas.height = h;
  const layerCtx = layerCanvas.getContext('2d');
  if (!layerCtx) return baseImageUrl;

  layerCtx.clearRect(0, 0, w, h);
  layerCtx.save();

  const containScale = Math.min(w / srcW, h / srcH);
  const effectiveScale = containScale * (params.scale ?? 1);
  const offsetX = ((params.x ?? 0) / 100) * w;
  const offsetY = ((params.y ?? 0) / 100) * h;
  const rotationRad = ((params.rotation ?? 0) * Math.PI) / 180;

  layerCtx.translate(w / 2 + offsetX, h / 2 + offsetY);
  layerCtx.rotate(rotationRad);
  layerCtx.scale(
    effectiveScale * (params.flipH ? -1 : 1),
    effectiveScale * (params.flipV ? -1 : 1),
  );
  layerCtx.drawImage(layerImg, -srcW / 2, -srcH / 2, srcW, srcH);
  layerCtx.restore();

  // Optional mask multiplies with image 2's existing RGBA alpha channel
  if (maskUrl) {
    try {
      const maskImg = await loadImageElement(maskUrl);
      applyRedChannelMask(layerCtx, maskImg, w, h, Boolean(params.invertMask));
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

export async function renderBlur(
  imageUrl: string,
  params: BlurParams,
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

  if (params.radius <= 0) {
    return baseCanvas.toDataURL('image/png');
  }

  const blurCanvas = document.createElement('canvas');
  blurCanvas.width = w;
  blurCanvas.height = h;
  const blurCtx = blurCanvas.getContext('2d');
  if (!blurCtx) return imageUrl;

  blurCtx.filter = `blur(${params.radius}px)`;
  blurCtx.drawImage(img, 0, 0, w, h);
  blurCtx.filter = 'none';

  if (maskUrl) {
    try {
      const maskImg = await loadImageElement(maskUrl);
      applyRedChannelMask(blurCtx, maskImg, w, h, params.invertMask);
      baseCtx.drawImage(blurCanvas, 0, 0);
      return baseCanvas.toDataURL('image/png');
    } catch {
      // Fallback if mask failed to load
    }
  }

  return blurCanvas.toDataURL('image/png');
}

export async function renderAddTextStyled(
  imageUrl: string,
  params: AddTextStyledParams,
): Promise<string> {
  const img = await loadImageElement(imageUrl);
  const w = img.naturalWidth || 1024;
  const h = img.naturalHeight || 1024;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return imageUrl;

  ctx.drawImage(img, 0, 0, w, h);

  const rawText = params.text ?? '';
  if (!rawText.trim()) {
    return canvas.toDataURL('image/png');
  }

  const fontSize = Math.max(12, Math.round(w * 0.08 * params.scale));
  const effectiveWeight = params.bold ? 'bold' : params.fontWeight;
  const italicPrefix = params.italic ? 'italic ' : '';

  ctx.save();
  ctx.font = `${italicPrefix}${effectiveWeight} ${fontSize}px ${params.fontFamily}`;
  ctx.fillStyle = params.color || '#FFFFFF';
  ctx.textBaseline = 'middle';
  ctx.textAlign = params.align;
  ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
  ctx.shadowBlur = Math.max(4, Math.round(fontSize * 0.12));
  ctx.shadowOffsetY = Math.max(2, Math.round(fontSize * 0.04));

  const lines = rawText.split('\n');
  const lineHeight = fontSize * 1.18;
  const boxWidth = w * 0.84;
  const centerX = w / 2 + (params.positionX / 100) * w;
  const centerY = h / 2 + (params.positionY / 100) * h;

  const anchorX =
    params.align === 'left'
      ? centerX - boxWidth / 2
      : params.align === 'right'
        ? centerX + boxWidth / 2
        : centerX;

  const startY = centerY - ((lines.length - 1) * lineHeight) / 2;
  lines.forEach((line, idx) => {
    ctx.fillText(line, anchorX, startY + idx * lineHeight, boxWidth);
  });

  ctx.restore();
  return canvas.toDataURL('image/png');
}
