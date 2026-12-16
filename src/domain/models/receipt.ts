import type { CurrencyCode, PaymentMethod } from './common';
import type { ExpenseItemLine } from './expense';

export type FieldConfidence = 'high' | 'medium' | 'low';

export interface ExtractedField<T> {
  value: T;
  confidence: FieldConfidence;
}

export interface ReceiptAttachment {
  id: string;
  mimeType: 'image/webp' | 'image/jpeg';
  sizeBytes: number;
  width: number;
  height: number;
  imageBlob: Blob;
  rawOcrText?: string;
  ocrEngine: 'gemini' | 'tesseract' | 'none';
  createdAt: string;
}

export interface ReceiptExtractionResult {
  engine: 'gemini' | 'tesseract' | 'manual_fallback';
  overallConfidence: FieldConfidence;
  merchant?: ExtractedField<string>;
  occurredOn?: ExtractedField<string>;
  totalAmountMinor?: ExtractedField<number>;
  taxAmountMinor?: ExtractedField<number>;
  currency?: ExtractedField<CurrencyCode>;
  suggestedCategorySlug?: ExtractedField<string>;
  paymentMethod?: ExtractedField<PaymentMethod>;
  items: ExpenseItemLine[];
  rawText?: string;
  errorMessage?: string;
}
