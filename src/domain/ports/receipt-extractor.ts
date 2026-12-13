import type { CurrencyCode } from '../models/common';
import type { ReceiptExtractionResult } from '../models/receipt';

export interface ReceiptCategoryHint {
  slug: string;
  name: string;
}

export interface IReceiptExtractor {
  readonly engine: 'gemini' | 'tesseract' | 'manual_fallback';
  extract(
    image: Blob,
    categories: ReadonlyArray<ReceiptCategoryHint>,
    baseCurrency: CurrencyCode,
  ): Promise<ReceiptExtractionResult>;
}
