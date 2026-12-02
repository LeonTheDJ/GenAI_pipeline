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

function loadImageElement(src: string): Promise<HTMLImageElement> {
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

function createCanvas2D(
  width: number,
  height: number,
): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  return { canvas, ctx };
}

function drawCenteredTransformedImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  canvasWidth: number,
  canvasHeight: number,
  offsetX: number,
  offsetY: number,
  effectiveScale: number,
  rotationDeg: number,
  flipH = false,
  flipV = false,
): void {
  const srcW = img.naturalWidth || canvasWidth;
  const srcH = img.naturalHeight || canvasHeight;

  ctx.save();
  ctx.translate(canvasWidth / 2 + offsetX, canvasHeight / 2 + offsetY);
  ctx.rotate((rotationDeg * Math.PI) / 180);
  ctx.scale(
    effectiveScale * (flipH ? -1 : 1),
    effectiveScale * (flipV ? -1 : 1),
  );
  ctx.drawImage(img, -srcW / 2, -srcH / 2, srcW, srcH);
  ctx.restore();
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
  const maskSurface = createCanvas2D(width, height);
  if (!maskSurface) return;

  maskSurface.ctx.clearRect(0, 0, width, height);
  maskSurface.ctx.drawImage(maskImg, 0, 0, width, height);
  const maskData = maskSurface.ctx.getImageData(0, 0, width, height).data;
  const targetData = targetCtx.getImageData(0, 0, width, height);
  const pixels = targetData.data;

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

async function renderFilteredEffectWithMask(
  imageUrl: string,
  filterCss: string | null,
  maskUrl?: string | null,
  invertMask = false,
): Promise<string> {
  const img = await loadImageElement(imageUrl);
  const w = img.naturalWidth || 512;
  const h = img.naturalHeight || 512;

  const baseSurface = createCanvas2D(w, h);
  if (!baseSurface) return imageUrl;
  baseSurface.ctx.drawImage(img, 0, 0, w, h);

  if (!filterCss) {
    return baseSurface.canvas.toDataURL('image/png');
  }

  const effectSurface = createCanvas2D(w, h);
  if (!effectSurface) return imageUrl;
  effectSurface.ctx.filter = filterCss;
  effectSurface.ctx.drawImage(img, 0, 0, w, h);
  effectSurface.ctx.filter = 'none';

  if (maskUrl) {
    try {
      const maskImg = await loadImageElement(maskUrl);
      applyRedChannelMask(effectSurface.ctx, maskImg, w, h, invertMask);
      baseSurface.ctx.drawImage(effectSurface.canvas, 0, 0);
      return baseSurface.canvas.toDataURL('image/png');
    } catch {
      // Fallback to unmasked effect if mask fails to load
    }
  }

  return effectSurface.canvas.toDataURL('image/png');
}

export async function extractAlphaMaskDataUrl(srcUrl: string): Promise<string> {
  const img = await loadImageElement(srcUrl);
  const w = img.naturalWidth || img.width || 512;
  const h = img.naturalHeight || img.height || 512;
  const surface = createCanvas2D(w, h);
  if (!surface) {
    throw new Error('Could not initialize 2D context for alpha preview');
  }

  surface.ctx.drawImage(img, 0, 0);
  const imageData = surface.ctx.getImageData(0, 0, w, h);
  const data = imageData.data;
  for (let i = 0; i < data.length; i += 4) {
    const alpha = data[i + 3];
    data[i] = alpha;
    data[i + 1] = alpha;
    data[i + 2] = alpha;
    data[i + 3] = 255;
  }
  surface.ctx.putImageData(imageData, 0, 0);
  return surface.canvas.toDataURL('image/png');
}

export async function renderColorCorrect(
  imageUrl: string,
  params: ColorCorrectParams,
  maskUrl?: string | null,
): Promise<string> {
  const filterCss = `hue-rotate(${params.hue}deg) saturate(${params.saturation}%) brightness(${params.brightness}%) contrast(${params.contrast}%)`;
  return renderFilteredEffectWithMask(imageUrl, filterCss, maskUrl);
}

export async function renderBlur(
  imageUrl: string,
  params: BlurParams,
  maskUrl?: string | null,
): Promise<string> {
  const filterCss = params.radius > 0 ? `blur(${params.radius}px)` : null;
  return renderFilteredEffectWithMask(imageUrl, filterCss, maskUrl, params.invertMask);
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

  const surface = createCanvas2D(safeCanvasWidth, safeCanvasHeight);
  if (!surface) return imageUrl;

  surface.ctx.clearRect(0, 0, safeCanvasWidth, safeCanvasHeight);

  let baseScale = 1;
  if (params.fitMode === 'contain') {
    baseScale = Math.min(safeCanvasWidth / srcW, safeCanvasHeight / srcH);
  } else if (params.fitMode === 'cover') {
    baseScale = Math.max(safeCanvasWidth / srcW, safeCanvasHeight / srcH);
  }

  drawCenteredTransformedImage(
    surface.ctx,
    img,
    safeCanvasWidth,
    safeCanvasHeight,
    offsetX,
    offsetY,
    baseScale * scale,
    rotation,
    params.flipH,
    params.flipV,
  );

  return surface.canvas.toDataURL('image/png');
}

const COMPOSITE_OP_MAP: Record<BlendParams['blendMode'], GlobalCompositeOperation> = {
  normal: 'source-over',
  multiply: 'multiply',
  screen: 'screen',
  overlay: 'overlay',
};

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

  const baseSurface = createCanvas2D(w, h);
  const layerSurface = createCanvas2D(w, h);
  if (!baseSurface || !layerSurface) return baseImageUrl;

  baseSurface.ctx.clearRect(0, 0, w, h);
  baseSurface.ctx.drawImage(baseImg, 0, 0, w, h);

  layerSurface.ctx.clearRect(0, 0, w, h);
  const containScale = Math.min(w / srcW, h / srcH);
  const effectiveScale = containScale * (params.scale ?? 1);
  const offsetX = ((params.x ?? 0) / 100) * w;
  const offsetY = ((params.y ?? 0) / 100) * h;

  drawCenteredTransformedImage(
    layerSurface.ctx,
    layerImg,
    w,
    h,
    offsetX,
    offsetY,
    effectiveScale,
    params.rotation ?? 0,
    params.flipH,
    params.flipV,
  );

  if (maskUrl) {
    try {
      const maskImg = await loadImageElement(maskUrl);
      applyRedChannelMask(layerSurface.ctx, maskImg, w, h, Boolean(params.invertMask));
    } catch {
      // Proceed without mask if mask fails to load
    }
  }

  baseSurface.ctx.save();
  baseSurface.ctx.globalCompositeOperation = COMPOSITE_OP_MAP[params.blendMode] ?? 'source-over';
  baseSurface.ctx.globalAlpha = Math.max(0, Math.min(1, params.opacity / 100));
  baseSurface.ctx.drawImage(layerSurface.canvas, 0, 0);
  baseSurface.ctx.restore();

  return baseSurface.canvas.toDataURL('image/png');
}

function getTextAnchorX(
  align: AddTextStyledParams['align'],
  centerX: number,
  boxWidth: number,
): number {
  if (align === 'left') return centerX - boxWidth / 2;
  if (align === 'right') return centerX + boxWidth / 2;
  return centerX;
}

export async function renderAddTextStyled(
  imageUrl: string,
  params: AddTextStyledParams,
): Promise<string> {
  const img = await loadImageElement(imageUrl);
  const w = img.naturalWidth || 1024;
  const h = img.naturalHeight || 1024;

  const surface = createCanvas2D(w, h);
  if (!surface) return imageUrl;

  surface.ctx.drawImage(img, 0, 0, w, h);

  const rawText = params.text ?? '';
  if (!rawText.trim()) {
    return surface.canvas.toDataURL('image/png');
  }

  const fontSize = Math.max(12, Math.round(w * 0.08 * params.scale));
  const effectiveWeight = params.bold ? 'bold' : params.fontWeight;
  const italicPrefix = params.italic ? 'italic ' : '';

  surface.ctx.save();
  surface.ctx.font = `${italicPrefix}${effectiveWeight} ${fontSize}px ${params.fontFamily}`;
  surface.ctx.fillStyle = params.color || '#FFFFFF';
  surface.ctx.textBaseline = 'middle';
  surface.ctx.textAlign = params.align;
  surface.ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
  surface.ctx.shadowBlur = Math.max(4, Math.round(fontSize * 0.12));
  surface.ctx.shadowOffsetY = Math.max(2, Math.round(fontSize * 0.04));

  const lines = rawText.split('\n');
  const lineHeight = fontSize * 1.18;
  const boxWidth = w * 0.84;
  const centerX = w / 2 + (params.positionX / 100) * w;
  const centerY = h / 2 + (params.positionY / 100) * h;
  const anchorX = getTextAnchorX(params.align, centerX, boxWidth);

  const startY = centerY - ((lines.length - 1) * lineHeight) / 2;
  lines.forEach((line, idx) => {
    surface.ctx.fillText(line, anchorX, startY + idx * lineHeight, boxWidth);
  });

  surface.ctx.restore();
  return surface.canvas.toDataURL('image/png');
}
