import type { PaymentMethod } from '../models/common';

export interface PdfParsedMovement {
  tempId: string;
  occurredOn: string;
  description: string;
  amountMinor: number;
  taxAmountMinor?: number;
  kind: 'expense' | 'income';
  paymentMethod?: PaymentMethod;
  suggestedCategoryId?: string;
  isPossibleDuplicate?: boolean;
}

export interface PdfImportExtraction {
  mode: 'single_receipt' | 'statement_batch' | 'image_fallback_needed';
  pageCount: number;
  movements: PdfParsedMovement[];
  rawText?: string;
  renderedPageBlob?: Blob;
  warningMessage?: string;
}

export interface IPdfStatementExtractor {
  extract(file: File): Promise<PdfImportExtraction>;
}
