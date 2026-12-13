import type {
  CompressedImage,
  IImageCompressor,
  ImageCompressionOptions,
} from '../../domain/ports/media';

const DEFAULT_MAX_DIMENSION = 1400;
const DEFAULT_MAX_BYTES = 350 * 1024;
const QUALITY_STEPS = [0.78, 0.65, 0.52, 0.4];

interface DecodedSource {
  width: number;
  height: number;
  drawTo: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
  cleanup: () => void;
}

async function decodeImageSource(file: Blob): Promise<DecodedSource> {
  if (typeof createImageBitmap === 'function') {
    const bitmap = await createImageBitmap(file);
    return {
      width: bitmap.width,
      height: bitmap.height,
      drawTo: (ctx, w, h) => ctx.drawImage(bitmap, 0, 0, w, h),
      cleanup: () => bitmap.close(),
    };
  }

  return new Promise<DecodedSource>((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        drawTo: (ctx, w, h) => ctx.drawImage(img, 0, 0, w, h),
        cleanup: () => URL.revokeObjectURL(url),
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('No se pudo leer la imagen seleccionada.'));
    };
    img.src = url;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: 'image/webp' | 'image/jpeg',
  quality: number,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

export class CanvasImageCompressor implements IImageCompressor {
  async compress(
    file: Blob,
    options?: ImageCompressionOptions,
  ): Promise<CompressedImage> {
    const maxDimension = options?.maxDimension ?? DEFAULT_MAX_DIMENSION;
    const maxBytes = options?.maxBytes ?? DEFAULT_MAX_BYTES;

    const source = await decodeImageSource(file);

    try {
      const largest = Math.max(source.width, source.height) || 1;
      const scale = largest > maxDimension ? maxDimension / largest : 1;
      const targetWidth = Math.max(1, Math.round(source.width * scale));
      const targetHeight = Math.max(1, Math.round(source.height * scale));

      const canvas = document.createElement('canvas');
      canvas.width = targetWidth;
      canvas.height = targetHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('No se pudo inicializar el compresor de imagen.');
      }

      ctx.drawImage = ctx.drawImage.bind(ctx);
      source.drawTo(ctx, targetWidth, targetHeight);

      let chosenMime: 'image/webp' | 'image/jpeg' = 'image/webp';
      let lastBlob: Blob | null = null;

      // Comprobar si el navegador codifica WebP realmente; si no, usar JPEG.
      const probe = await canvasToBlob(canvas, 'image/webp', QUALITY_STEPS[0]);
      if (!probe || probe.type !== 'image/webp') {
        chosenMime = 'image/jpeg';
      } else {
        lastBlob = probe;
        if (probe.size <= maxBytes) {
          return {
            blob: probe,
            mimeType: 'image/webp',
            sizeBytes: probe.size,
            width: targetWidth,
            height: targetHeight,
          };
        }
      }

      for (const quality of QUALITY_STEPS) {
        const candidate = await canvasToBlob(canvas, chosenMime, quality);
        if (!candidate) continue;
        lastBlob = candidate;
        if (candidate.size <= maxBytes) {
          return {
            blob: candidate,
            mimeType: chosenMime,
            sizeBytes: candidate.size,
            width: targetWidth,
            height: targetHeight,
          };
        }
      }

      if (!lastBlob) {
        throw new Error('No se pudo comprimir la imagen.');
      }

      return {
        blob: lastBlob,
        mimeType: chosenMime,
        sizeBytes: lastBlob.size,
        width: targetWidth,
        height: targetHeight,
      };
    } finally {
      source.cleanup();
    }
  }
}
