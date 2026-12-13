import type { CurrencyCode } from '../../domain/models/common';
import type { ReceiptExtractionResult } from '../../domain/models/receipt';
import type { AppSettings } from '../../domain/models/settings';
import type {
  IReceiptExtractor,
  ReceiptCategoryHint,
} from '../../domain/ports/receipt-extractor';
import { GeminiVisionExtractor } from './gemini-extractor';
import { TesseractOfflineExtractor } from './tesseract-extractor';

export class ManualFallbackExtractor implements IReceiptExtractor {
  readonly engine = 'manual_fallback' as const;
  private readonly message: string;

  constructor(
    message = 'Completa los datos manualmente. Tu foto quedó adjunta.',
  ) {
    this.message = message;
  }

  async extract(): Promise<ReceiptExtractionResult> {
    return {
      engine: 'manual_fallback',
      overallConfidence: 'low',
      items: [],
      errorMessage: this.message,
    };
  }
}

class DualFallbackExtractor implements IReceiptExtractor {
  readonly engine = 'gemini' as const;

  constructor(
    private readonly primary: IReceiptExtractor,
    private readonly offline: IReceiptExtractor,
  ) {}

  async extract(
    image: Blob,
    categories: ReadonlyArray<ReceiptCategoryHint>,
    baseCurrency: CurrencyCode,
  ): Promise<ReceiptExtractionResult> {
    try {
      return await this.primary.extract(image, categories, baseCurrency);
    } catch (primaryError) {
      const reason =
        primaryError instanceof Error
          ? primaryError.message
          : 'No se pudo conectar con Gemini.';
      try {
        const fallbackResult = await this.offline.extract(
          image,
          categories,
          baseCurrency,
        );
        return {
          ...fallbackResult,
          errorMessage: `${reason} Se usó el lector local offline como respaldo.`,
        };
      } catch {
        return {
          engine: 'manual_fallback',
          overallConfidence: 'low',
          items: [],
          errorMessage:
            'No se pudo leer automáticamente la factura. Tu foto quedó guardada; completa los datos abajo.',
        };
      }
    }
  }
}

class SafeOfflineExtractor implements IReceiptExtractor {
  readonly engine = 'tesseract' as const;

  constructor(private readonly inner: IReceiptExtractor) {}

  async extract(
    image: Blob,
    categories: ReadonlyArray<ReceiptCategoryHint>,
    baseCurrency: CurrencyCode,
  ): Promise<ReceiptExtractionResult> {
    try {
      return await this.inner.extract(image, categories, baseCurrency);
    } catch {
      return {
        engine: 'manual_fallback',
        overallConfidence: 'low',
        items: [],
        errorMessage:
          'No se pudo leer automáticamente la factura. Tu foto quedó guardada; completa los datos abajo.',
      };
    }
  }
}

export interface ExtractorFactoryDeps {
  fetchImpl?: typeof fetch;
  isOnline?: () => boolean;
  offlineExtractor?: IReceiptExtractor;
}

export function createReceiptExtractor(
  settings: AppSettings,
  deps?: ExtractorFactoryDeps,
): IReceiptExtractor {
  if (settings.ocrProvider === 'manual_only') {
    return new ManualFallbackExtractor(
      'Modo manual activo. Completa los datos usando la foto de referencia.',
    );
  }

  const offline = deps?.offlineExtractor ?? new TesseractOfflineExtractor();
  const isOnline =
    deps?.isOnline?.() ??
    (typeof navigator !== 'undefined' ? navigator.onLine : true);

  const hasGeminiCreds = Boolean(
    settings.geminiProxyUrl?.trim() || settings.geminiApiKey?.trim(),
  );

  if (settings.ocrProvider === 'gemini' && hasGeminiCreds && isOnline) {
    const gemini = new GeminiVisionExtractor({
      apiKey: settings.geminiApiKey,
      proxyUrl: settings.geminiProxyUrl,
      fetchImpl: deps?.fetchImpl,
    });
    return new DualFallbackExtractor(gemini, offline);
  }

  return new SafeOfflineExtractor(offline);
}
