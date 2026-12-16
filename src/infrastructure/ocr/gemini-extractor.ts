import { z } from 'zod';
import type { CurrencyCode } from '../../domain/models/common';
import type {
  FieldConfidence,
  ReceiptExtractionResult,
} from '../../domain/models/receipt';
import type {
  IReceiptExtractor,
  ReceiptCategoryHint,
} from '../../domain/ports/receipt-extractor';

const geminiItemSchema = z.object({
  description: z.string().trim().min(1),
  quantity: z.number().positive().optional(),
  unitPriceMinor: z.number().int().nonnegative().optional(),
  totalPriceMinor: z.number().int().nonnegative(),
});

const geminiReceiptResponseSchema = z.object({
  merchant: z.string().trim().min(1).nullable().optional(),
  merchantConfidence: z.enum(['high', 'medium', 'low']).optional(),
  occurredOn: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
  dateConfidence: z.enum(['high', 'medium', 'low']).optional(),
  totalAmountMinor: z.number().int().positive().nullable().optional(),
  totalConfidence: z.enum(['high', 'medium', 'low']).optional(),
  taxAmountMinor: z.number().int().nonnegative().nullable().optional(),
  currency: z.enum(['COP', 'USD', 'MXN', 'EUR']).nullable().optional(),
  suggestedCategorySlug: z.string().trim().nullable().optional(),
  paymentMethod: z
    .enum(['cash', 'debit_card', 'credit_card', 'transfer', 'other'])
    .nullable()
    .optional(),
  paymentMethodConfidence: z.enum(['high', 'medium', 'low']).optional(),
  items: z.array(geminiItemSchema).optional().default([]),
});

export interface GeminiExtractorConfig {
  apiKey?: string;
  proxyUrl?: string;
  model?: string;
  fetchImpl?: typeof fetch;
}

async function blobToBase64(blob: Blob): Promise<string> {
  if (typeof FileReader !== 'undefined') {
    return new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = String(reader.result || '');
        const commaIndex = result.indexOf(',');
        resolve(commaIndex >= 0 ? result.slice(commaIndex + 1) : result);
      };
      reader.onerror = () => reject(new Error('No se pudo codificar la imagen.'));
      reader.readAsDataURL(blob);
    });
  }

  const buffer = await blob.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function buildPrompt(
  categories: ReadonlyArray<ReceiptCategoryHint>,
  baseCurrency: CurrencyCode,
): string {
  const categoryList = categories
    .map((c) => `${c.slug} (${c.name})`)
    .join(', ');

  return [
    'Analiza la imagen de esta factura o recibo de compra y responde SOLO con un objeto JSON válido.',
    `Moneda base esperada: ${baseCurrency}. Para COP usa montos enteros en pesos (sin centavos); en tirillas colombianas tanto coma (53,667) como punto (53.667) seguidos de 3 dígitos son separadores de miles (53667), NO decimales. Para USD/MXN/EUR usa centavos enteros.`,
    'Reglas importantes para facturas electrónicas/POS:',
    '- merchant: nombre comercial principal del establecimiento (ignora encabezados legales como NIT, régimen, resolución o texto de teclado/fondo).',
    '- occurredOn: fecha real de emisión/compra (FECHA: ...), NO uses las fechas de autorización DIAN (FECHA INICIO, HASTA, RES ...).',
    '- totalAmountMinor: el TOTAL A PAGAR / TOTAL DE FACTURA final.',
    '- taxAmountMinor: suma de los impuestos pagados (IVA, Impoconsumo). En tablas DESCRIPCION | BASE | IMPUESTO (ej. "IVA DE: 19 | 267 | 51"), toma el valor de la columna IMPUESTO (51), NO la tasa (19) ni la BASE gravable (267).',
    '- paymentMethod: usa el MEDIO DE PAGO específico ("TARJETA DEBITO" -> "debit_card", "TARJETA CREDITO"/Visa/Mastercard -> "credit_card", "EFECTIVO" -> "cash", "NEQUI"/"DAVIPLATA"/"PSE"/"TRANSFERENCIA" -> "transfer"). Ignora "FORMA DE PAGO: CONTADO" si hay un medio específico.',
    `Categorías disponibles (elige el slug más cercano): ${categoryList || 'otros'}.`,
    'Estructura JSON exacta:',
    '{',
    '  "merchant": string | null,',
    '  "merchantConfidence": "high" | "medium" | "low",',
    '  "occurredOn": "YYYY-MM-DD" | null,',
    '  "dateConfidence": "high" | "medium" | "low",',
    '  "totalAmountMinor": number | null,',
    '  "totalConfidence": "high" | "medium" | "low",',
    '  "taxAmountMinor": number | null,',
    '  "currency": "COP" | "USD" | "MXN" | "EUR" | null,',
    '  "suggestedCategorySlug": string | null,',
    '  "paymentMethod": "cash" | "debit_card" | "credit_card" | "transfer" | "other" | null,',
    '  "paymentMethodConfidence": "high" | "medium" | "low",',
    '  "items": [{ "description": string, "quantity"?: number, "unitPriceMinor"?: number, "totalPriceMinor": number }]',
    '}',
  ].join('\n');
}

function computeOverallConfidence(
  total?: FieldConfidence,
  date?: FieldConfidence,
  merchant?: FieldConfidence,
): FieldConfidence {
  if (total === 'high' && (date === 'high' || merchant === 'high')) {
    return 'high';
  }
  if (total || date || merchant) {
    return 'medium';
  }
  return 'low';
}

export class GeminiVisionExtractor implements IReceiptExtractor {
  readonly engine = 'gemini' as const;
  private readonly apiKey?: string;
  private readonly proxyUrl?: string;
  private readonly model: string;
  private readonly fetchImpl: typeof fetch;

  constructor(config: GeminiExtractorConfig) {
    this.apiKey = config.apiKey?.trim() || undefined;
    this.proxyUrl = config.proxyUrl?.trim() || undefined;
    this.model = config.model ?? 'gemini-2.5-flash';
    this.fetchImpl =
      config.fetchImpl ?? ((...args) => globalThis.fetch(...args));
  }

  async extract(
    image: Blob,
    categories: ReadonlyArray<ReceiptCategoryHint>,
    baseCurrency: CurrencyCode,
  ): Promise<ReceiptExtractionResult> {
    if (!this.proxyUrl && !this.apiKey) {
      throw new Error('Configura tu API Key de Gemini o una URL de proxy.');
    }

    const base64Data = await blobToBase64(image);
    const mimeType = image.type || 'image/webp';
    const prompt = buildPrompt(categories, baseCurrency);

    const requestBody = {
      contents: [
        {
          parts: [
            { text: prompt },
            {
              inline_data: {
                mime_type: mimeType,
                data: base64Data,
              },
            },
          ],
        },
      ],
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: 0.1,
      },
    };

    const endpoint = this.proxyUrl
      ? this.proxyUrl
      : `https://generativelanguage.googleapis.com/v1beta/models/${this.model}:generateContent?key=${encodeURIComponent(this.apiKey ?? '')}`;

    const doFetch = this.fetchImpl;
    const response = await doFetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(requestBody),
    });

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        throw new Error('La API Key de Gemini no es válida o no tiene permisos.');
      }
      throw new Error(
        `No pudimos analizar la factura con Gemini (código ${response.status}).`,
      );
    }

    const jsonPayload = (await response.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };

    const rawText =
      jsonPayload?.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
    if (!rawText) {
      throw new Error('Gemini no devolvió datos legibles para esta factura.');
    }

    const parsedJson = JSON.parse(rawText) as unknown;
    const validated = geminiReceiptResponseSchema.parse(parsedJson);

    const availableSlugs = new Set(categories.map((c) => c.slug));
    const validSuggestedSlug =
      validated.suggestedCategorySlug &&
      availableSlugs.has(validated.suggestedCategorySlug)
        ? validated.suggestedCategorySlug
        : undefined;

    return {
      engine: 'gemini',
      overallConfidence: computeOverallConfidence(
        validated.totalConfidence,
        validated.dateConfidence,
        validated.merchantConfidence,
      ),
      merchant: validated.merchant
        ? {
            value: validated.merchant,
            confidence: validated.merchantConfidence ?? 'high',
          }
        : undefined,
      occurredOn: validated.occurredOn
        ? {
            value: validated.occurredOn,
            confidence: validated.dateConfidence ?? 'high',
          }
        : undefined,
      totalAmountMinor: validated.totalAmountMinor
        ? {
            value: validated.totalAmountMinor,
            confidence: validated.totalConfidence ?? 'high',
          }
        : undefined,
      taxAmountMinor:
        validated.taxAmountMinor !== undefined &&
        validated.taxAmountMinor !== null
          ? { value: validated.taxAmountMinor, confidence: 'medium' }
          : undefined,
      currency: validated.currency
        ? { value: validated.currency, confidence: 'high' }
        : { value: baseCurrency, confidence: 'medium' },
      suggestedCategorySlug: validSuggestedSlug
        ? { value: validSuggestedSlug, confidence: 'medium' }
        : undefined,
      paymentMethod: validated.paymentMethod
        ? {
            value: validated.paymentMethod,
            confidence: validated.paymentMethodConfidence ?? 'high',
          }
        : undefined,
      items: validated.items ?? [],
      rawText,
    };
  }
}
