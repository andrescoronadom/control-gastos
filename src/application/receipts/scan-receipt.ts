import type { ReceiptExtractionResult } from '../../domain/models/receipt';
import type { AppSettings } from '../../domain/models/settings';
import type {
  CompressedImage,
  IImageCompressor,
} from '../../domain/ports/media';
import type {
  IReceiptExtractor,
  ReceiptCategoryHint,
} from '../../domain/ports/receipt-extractor';

export interface ScanReceiptParams {
  file: Blob;
  settings: AppSettings;
  categories: ReadonlyArray<ReceiptCategoryHint>;
  compressor: IImageCompressor;
  extractor: IReceiptExtractor;
}

export interface ScanReceiptOutcome {
  compressed: CompressedImage;
  extraction: ReceiptExtractionResult;
}

export async function scanAndPrepareReceipt(
  params: ScanReceiptParams,
): Promise<ScanReceiptOutcome> {
  const compressed = await params.compressor.compress(params.file, {
    maxDimension: 1400,
    maxBytes: 350 * 1024,
  });

  try {
    const extraction = await params.extractor.extract(
      compressed.blob,
      params.categories,
      params.settings.baseCurrency,
    );
    return { compressed, extraction };
  } catch {
    return {
      compressed,
      extraction: {
        engine: 'manual_fallback',
        overallConfidence: 'low',
        items: [],
        errorMessage:
          'No pudimos leer automáticamente la factura. Tu foto quedó guardada para completarla manualmente.',
      },
    };
  }
}
