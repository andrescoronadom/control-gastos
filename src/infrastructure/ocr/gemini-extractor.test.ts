import { describe, expect, it, vi } from 'vitest';
import type { ReceiptCategoryHint } from '../../domain/ports/receipt-extractor';
import { GeminiVisionExtractor } from './gemini-extractor';

const CATEGORIES: ReceiptCategoryHint[] = [
  { slug: 'insumos', name: 'Insumos / Materia Prima' },
  { slug: 'otros', name: 'Otros' },
];

describe('GeminiVisionExtractor', () => {
  it('parsea respuesta JSON estructurada válida desde Gemini API', async () => {
    const mockFetch = vi.fn(async () =>
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      merchant: 'Casa del Repostero',
                      merchantConfidence: 'high',
                      occurredOn: '2026-12-11',
                      dateConfidence: 'high',
                      totalAmountMinor: 92500,
                      totalConfidence: 'high',
                      taxAmountMinor: 14768,
                      currency: 'COP',
                      suggestedCategorySlug: 'insumos',
                      paymentMethod: 'debit_card',
                      paymentMethodConfidence: 'high',
                      items: [
                        { description: 'Cacao 1kg', totalPriceMinor: 52500 },
                        { description: 'Moldes silicona', totalPriceMinor: 40000 },
                      ],
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    const extractor = new GeminiVisionExtractor({
      apiKey: 'fake-key',
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    const blob = new Blob(['fake-image'], { type: 'image/webp' });
    const result = await extractor.extract(blob, CATEGORIES, 'COP');

    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(result.engine).toBe('gemini');
    expect(result.overallConfidence).toBe('high');
    expect(result.merchant?.value).toBe('Casa del Repostero');
    expect(result.totalAmountMinor?.value).toBe(92500);
    expect(result.taxAmountMinor?.value).toBe(14768);
    expect(result.suggestedCategorySlug?.value).toBe('insumos');
    expect(result.paymentMethod?.value).toBe('debit_card');
    expect(result.items).toHaveLength(2);
  });

  it('usa proxyUrl cuando está configurado y lanza mensaje claro en error HTTP 401', async () => {
    const mockFetch = vi.fn<typeof fetch>(
      async () => new Response('Unauthorized', { status: 401 }),
    );

    const extractor = new GeminiVisionExtractor({
      proxyUrl: 'https://mi-proxy.example.com/ocr',
      fetchImpl: mockFetch,
    });

    const blob = new Blob(['fake-image'], { type: 'image/webp' });

    await expect(extractor.extract(blob, CATEGORIES, 'COP')).rejects.toThrow(
      'API Key de Gemini no es válida',
    );
    expect(mockFetch.mock.calls[0][0]).toBe(
      'https://mi-proxy.example.com/ocr',
    );
  });
});
