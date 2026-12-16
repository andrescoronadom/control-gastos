import type { CurrencyCode } from '../../domain/models/common';
import type { ReceiptExtractionResult } from '../../domain/models/receipt';
import type {
  IReceiptExtractor,
  ReceiptCategoryHint,
} from '../../domain/ports/receipt-extractor';
import { parseReceiptText } from './heuristic-parser';

const DEFAULT_OCR_TIMEOUT_MS = 25_000;
const OCR_MIN_TARGET_WIDTH = 1400;
const OCR_MAX_TARGET_DIM = 2200;

async function decodeImageForPreprocess(
  blob: Blob,
): Promise<{
  width: number;
  height: number;
  drawTo: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
  cleanup: () => void;
} | null> {
  if (typeof document === 'undefined') return null;

  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(blob);
      if (bitmap.width > 0 && bitmap.height > 0) {
        return {
          width: bitmap.width,
          height: bitmap.height,
          drawTo: (ctx, w, h) => ctx.drawImage(bitmap, 0, 0, w, h),
          cleanup: () => bitmap.close(),
        };
      }
      bitmap.close();
    } catch {
      // Continuar con fallback de Image + objectURL.
    }
  }

  if (typeof Image !== 'undefined' && typeof URL.createObjectURL === 'function') {
    try {
      const url = URL.createObjectURL(blob);
      return await new Promise((resolve) => {
        const img = new Image();
        img.onload = () => {
          const width = img.naturalWidth || img.width;
          const height = img.naturalHeight || img.height;
          if (width <= 0 || height <= 0) {
            URL.revokeObjectURL(url);
            resolve(null);
            return;
          }
          resolve({
            width,
            height,
            drawTo: (ctx, w, h) => ctx.drawImage(img, 0, 0, w, h),
            cleanup: () => URL.revokeObjectURL(url),
          });
        };
        img.onerror = () => {
          URL.revokeObjectURL(url);
          resolve(null);
        };
        img.src = url;
      });
    } catch {
      return null;
    }
  }

  return null;
}

/**
 * Escala, pasa a escala de grises y estira el contraste usando la región central
 * de la factura para reducir el impacto de fondos oscuros alrededor de tirillas térmicas.
 */
export async function preprocessReceiptForOcr(image: Blob): Promise<Blob> {
  const decoded = await decodeImageForPreprocess(image);
  if (!decoded) return image;

  try {
    let scale = 1;
    if (decoded.width < OCR_MIN_TARGET_WIDTH) {
      scale = OCR_MIN_TARGET_WIDTH / decoded.width;
    }
    const maxScaled = Math.max(decoded.width * scale, decoded.height * scale);
    if (maxScaled > OCR_MAX_TARGET_DIM) {
      scale *= OCR_MAX_TARGET_DIM / maxScaled;
    }

    const targetWidth = Math.max(1, Math.round(decoded.width * scale));
    const targetHeight = Math.max(1, Math.round(decoded.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return image;

    ctx.drawImage = ctx.drawImage.bind(ctx);
    decoded.drawTo(ctx, targetWidth, targetHeight);

    const imageData = ctx.getImageData(0, 0, targetWidth, targetHeight);
    const data = imageData.data;

    // Calcular percentiles aproximados (histograma) sobre la banda central (20%..80% X)
    // para calibrar el contraste sobre el papel blanco de la tirilla y no el fondo oscuro.
    const hist = new Uint32Array(256);
    const xMin = Math.floor(targetWidth * 0.2);
    const xMax = Math.ceil(targetWidth * 0.8);
    let sampleCount = 0;

    for (let y = 0; y < targetHeight; y += 2) {
      for (let x = xMin; x < xMax; x += 2) {
        const idx = (y * targetWidth + x) * 4;
        const lum = Math.round(
          0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2],
        );
        hist[lum] += 1;
        sampleCount += 1;
      }
    }

    let low = 40;
    let high = 235;
    if (sampleCount > 0) {
      const lowTarget = Math.floor(sampleCount * 0.03);
      const highTarget = Math.floor(sampleCount * 0.92);
      let acc = 0;
      let foundLow = false;
      for (let i = 0; i < 256; i += 1) {
        acc += hist[i];
        if (!foundLow && acc >= lowTarget) {
          low = i;
          foundLow = true;
        }
        if (acc >= highTarget) {
          high = i;
          break;
        }
      }
    }

    const span = Math.max(24, high - low);
    for (let i = 0; i < data.length; i += 4) {
      const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      const stretched = Math.max(
        0,
        Math.min(255, Math.round(((lum - low) / span) * 255)),
      );
      data[i] = stretched;
      data[i + 1] = stretched;
      data[i + 2] = stretched;
      data[i + 3] = 255;
    }

    ctx.putImageData(imageData, 0, 0);

    const processed = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((blob) => resolve(blob), 'image/png'),
    );
    return processed && processed.size > 0 ? processed : image;
  } catch {
    return image;
  } finally {
    decoded.cleanup();
  }
}

export class TesseractOfflineExtractor implements IReceiptExtractor {
  readonly engine = 'tesseract' as const;
  private readonly timeoutMs: number;

  constructor(timeoutMs = DEFAULT_OCR_TIMEOUT_MS) {
    this.timeoutMs = timeoutMs;
  }

  async extract(
    image: Blob,
    categories: ReadonlyArray<ReceiptCategoryHint>,
    baseCurrency: CurrencyCode,
  ): Promise<ReceiptExtractionResult> {
    const { createWorker } = await import('tesseract.js');
    let worker: Awaited<ReturnType<typeof createWorker>> | null = null;
    let timerId: ReturnType<typeof setTimeout> | undefined;

    const runOcr = async (): Promise<ReceiptExtractionResult> => {
      const ocrBlob = await preprocessReceiptForOcr(image);
      worker = await createWorker('spa');
      try {
        await (
          worker as unknown as {
            setParameters?: (params: Record<string, string>) => Promise<unknown>;
          }
        ).setParameters?.({
          preserve_interword_spaces: '1',
        });
      } catch {
        // Ignorar si el worker mock o versión no expone setParameters.
      }
      const result = await worker.recognize(ocrBlob);
      const rawText = result?.data?.text ?? '';
      return parseReceiptText(rawText, categories, baseCurrency, 'tesseract');
    };

    const timeoutPromise = new Promise<never>((_, reject) => {
      timerId = setTimeout(() => {
        reject(new Error('Tiempo de espera agotado para lectura local OCR.'));
      }, this.timeoutMs);
    });

    try {
      return await Promise.race([runOcr(), timeoutPromise]);
    } finally {
      if (timerId !== undefined) {
        clearTimeout(timerId);
      }
      if (worker) {
        await (worker as { terminate: () => Promise<unknown> })
          .terminate()
          .catch(() => {});
      }
    }
  }
}
