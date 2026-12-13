import { describe, expect, it } from 'vitest';
import type { IImageCompressor } from '../../domain/ports/media';
import type { IReceiptExtractor } from '../../domain/ports/receipt-extractor';
import { DEFAULT_SETTINGS } from '../../infrastructure/persistence/seeds';
import { scanAndPrepareReceipt } from './scan-receipt';

const fakeCompressor: IImageCompressor = {
  async compress(file) {
    return {
      blob: file,
      mimeType: 'image/webp',
      sizeBytes: 120_000,
      width: 1000,
      height: 1400,
    };
  },
};

describe('scanAndPrepareReceipt', () => {
  it('comprime la imagen y retorna el resultado del extractor', async () => {
    const okExtractor: IReceiptExtractor = {
      engine: 'gemini',
      async extract() {
        return {
          engine: 'gemini',
          overallConfidence: 'high',
          merchant: { value: 'Panadería Central', confidence: 'high' },
          occurredOn: { value: '2026-12-12', confidence: 'high' },
          totalAmountMinor: { value: 38000, confidence: 'high' },
          items: [],
        };
      },
    };

    const outcome = await scanAndPrepareReceipt({
      file: new Blob(['img'], { type: 'image/jpeg' }),
      settings: DEFAULT_SETTINGS,
      categories: [{ slug: 'insumos', name: 'Insumos' }],
      compressor: fakeCompressor,
      extractor: okExtractor,
    });

    expect(outcome.compressed.sizeBytes).toBe(120_000);
    expect(outcome.extraction.merchant?.value).toBe('Panadería Central');
    expect(outcome.extraction.totalAmountMinor?.value).toBe(38000);
  });

  it('conserva la imagen comprimida y retorna manual_fallback si el extractor falla', async () => {
    const failingExtractor: IReceiptExtractor = {
      engine: 'tesseract',
      async extract() {
        throw new Error('WASM error');
      },
    };

    const outcome = await scanAndPrepareReceipt({
      file: new Blob(['img'], { type: 'image/jpeg' }),
      settings: DEFAULT_SETTINGS,
      categories: [],
      compressor: fakeCompressor,
      extractor: failingExtractor,
    });

    expect(outcome.compressed.sizeBytes).toBe(120_000);
    expect(outcome.extraction.engine).toBe('manual_fallback');
    expect(outcome.extraction.errorMessage).toContain('Tu foto quedó guardada');
  });
});
