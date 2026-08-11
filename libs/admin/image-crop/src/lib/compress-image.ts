export interface CompressImageOptions {
  /** Longest side after downscale. Defaults to 1600. */
  maxDimension?: number;
  /** 0–1 encode quality. Defaults to 0.92 (high quality, smaller size). */
  quality?: number;
  /** Preferred output type. Defaults to webp with jpeg fallback. */
  mimeType?: 'image/webp' | 'image/jpeg' | 'image/png';
  fileName?: string;
}

export interface CropRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  type: string,
  quality: number,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), type, quality);
  });
}

async function encodeCanvas(
  canvas: HTMLCanvasElement,
  options: CompressImageOptions,
): Promise<File> {
  const quality = options.quality ?? 0.92;
  const preferred = options.mimeType ?? 'image/webp';
  const candidates =
    preferred === 'image/png'
      ? (['image/png'] as const)
      : preferred === 'image/jpeg'
        ? (['image/jpeg'] as const)
        : (['image/webp', 'image/jpeg'] as const);

  let blob: Blob | null = null;
  let mime = preferred;

  for (const type of candidates) {
    blob =
      type === 'image/png'
        ? await new Promise<Blob | null>((resolve) =>
            canvas.toBlob((b) => resolve(b), type),
          )
        : await canvasToBlob(canvas, type, quality);
    if (blob && blob.size > 0) {
      mime = type;
      break;
    }
  }

  if (!blob) {
    throw new Error('Image encoding failed');
  }

  const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
  const base =
    options.fileName?.replace(/\.[^.]+$/, '') ||
    `image-${Date.now()}`;

  return new File([blob], `${base}.${ext}`, { type: mime });
}

function loadImageFromSource(source: Blob | string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load image'));
    if (typeof source === 'string') {
      img.crossOrigin = 'anonymous';
      img.src = source;
    } else {
      img.src = URL.createObjectURL(source);
    }
  });
}

function drawScaled(
  source: CanvasImageSource,
  srcW: number,
  srcH: number,
  maxDimension: number,
): HTMLCanvasElement {
  const scale = Math.min(1, maxDimension / Math.max(srcW, srcH));
  const width = Math.max(1, Math.round(srcW * scale));
  const height = Math.max(1, Math.round(srcH * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas unsupported');
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, srcW, srcH, 0, 0, width, height);
  return canvas;
}

/** Downscale + high-quality encode (WebP/JPEG) without unnecessary re-encoding loss. */
export async function compressImage(
  file: Blob,
  options: CompressImageOptions = {},
): Promise<File> {
  const maxDimension = options.maxDimension ?? 1600;
  const img = await loadImageFromSource(file);
  try {
    const canvas = drawScaled(img, img.naturalWidth, img.naturalHeight, maxDimension);
    return encodeCanvas(canvas, {
      ...options,
      fileName:
        options.fileName ||
        (file instanceof File ? file.name : undefined),
    });
  } finally {
    if (img.src.startsWith('blob:')) {
      URL.revokeObjectURL(img.src);
    }
  }
}

/** Crop a natural-pixel rectangle, then downscale and encode. */
export async function cropAndCompressImage(
  source: Blob | string,
  crop: CropRect,
  options: CompressImageOptions = {},
): Promise<File> {
  const maxDimension = options.maxDimension ?? 1600;
  const img = await loadImageFromSource(source);
  try {
    const sx = Math.max(0, Math.floor(crop.x));
    const sy = Math.max(0, Math.floor(crop.y));
    const sw = Math.max(1, Math.min(Math.floor(crop.width), img.naturalWidth - sx));
    const sh = Math.max(1, Math.min(Math.floor(crop.height), img.naturalHeight - sy));

    const cropCanvas = document.createElement('canvas');
    cropCanvas.width = sw;
    cropCanvas.height = sh;
    const cropCtx = cropCanvas.getContext('2d');
    if (!cropCtx) {
      throw new Error('Canvas unsupported');
    }
    cropCtx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);

    const canvas = drawScaled(cropCanvas, sw, sh, maxDimension);
    return encodeCanvas(canvas, options);
  } finally {
    if (typeof source !== 'string' && img.src.startsWith('blob:')) {
      URL.revokeObjectURL(img.src);
    }
  }
}
