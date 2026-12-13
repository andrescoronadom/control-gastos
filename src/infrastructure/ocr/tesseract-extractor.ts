import type { CurrencyCode } from '../../domain/models/common';
import type { ReceiptExtractionResult } from '../../domain/models/receipt';
import type {
  IReceiptExtractor,
  ReceiptCategoryHint,
} from '../../domain/ports/receipt-extractor';
import { parseReceiptText } from './heuristic-parser';

export class TesseractOfflineExtractor implements IReceiptExtractor {
  readonly engine = 'tesseract' as const;

  async extract(
    image: Blob,
    categories: ReadonlyArray<ReceiptCategoryHint>,
    baseCurrency: CurrencyCode,
  ): Promise<ReceiptExtractionResult> {
    const { createWorker } = await import('tesseract.js');
    const worker = await createWorker('spa');
    try {
      const result = await worker.recognize(image);
      const rawText = result?.data?.text ?? '';
      return parseReceiptText(rawText, categories, baseCurrency, 'tesseract');
    } finally {
      await worker.terminate();
    }
  }
}
