import type { CurrencyCode } from '../../domain/models/common';
import type { ReceiptExtractionResult } from '../../domain/models/receipt';
import type {
  IReceiptExtractor,
  ReceiptCategoryHint,
} from '../../domain/ports/receipt-extractor';
import { parseReceiptText } from './heuristic-parser';

const DEFAULT_OCR_TIMEOUT_MS = 15_000;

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
      worker = await createWorker('spa');
      const result = await worker.recognize(image);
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
