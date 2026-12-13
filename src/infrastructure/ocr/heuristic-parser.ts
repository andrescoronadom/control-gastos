import type { CurrencyCode } from '../../domain/models/common';
import type { ExpenseItemLine } from '../../domain/models/expense';
import type {
  ExtractedField,
  FieldConfidence,
  ReceiptExtractionResult,
} from '../../domain/models/receipt';
import type { ReceiptCategoryHint } from '../../domain/ports/receipt-extractor';
import { CURRENCY_CONFIGS } from '../../domain/models/common';
import { normalizeText } from '../../domain/services/text';

const SPANISH_MONTHS: Record<string, number> = {
  ene: 1,
  enero: 1,
  feb: 2,
  febrero: 2,
  mar: 3,
  marzo: 3,
  abr: 4,
  abril: 4,
  may: 5,
  mayo: 5,
  jun: 6,
  junio: 6,
  jul: 7,
  julio: 7,
  ago: 8,
  agosto: 8,
  sep: 9,
  sept: 9,
  septiembre: 9,
  oct: 10,
  octubre: 10,
  nov: 11,
  noviembre: 11,
  dic: 12,
  diciembre: 12,
};

const CATEGORY_KEYWORDS: Array<{ slug: string; keywords: string[] }> = [
  {
    slug: 'medicamentos',
    keywords: [
      'farmacia',
      'drogueria',
      'cruz verde',
      'cafam',
      'pasteur',
      'medicamento',
      'acetaminofen',
      'ibuprofeno',
      'jarabe',
    ],
  },
  {
    slug: 'restaurante',
    keywords: [
      'restaurante',
      'asador',
      'pizzeria',
      'hamburguesa',
      'cafeteria',
      'cafe',
      'almuerzo',
      'comida',
      'crepes',
      'juan valdez',
      'propina',
    ],
  },
  {
    slug: 'insumos',
    keywords: [
      'harina',
      'azucar',
      'mantequilla',
      'chocolate',
      'cacao',
      'crema de leche',
      'leche condensada',
      'esencia',
      'levadura',
      'reposteria',
      'pasteleria',
      'insumos',
      'huevos',
    ],
  },
  {
    slug: 'empaques',
    keywords: [
      'empaque',
      'caja',
      'cajas',
      'bolsa',
      'domo',
      'blonda',
      'cinta',
      'desechable',
      'portatorta',
      'icopor',
    ],
  },
  {
    slug: 'envios',
    keywords: [
      'domicilio',
      'envio',
      'mensajeria',
      'servientrega',
      'interrapidisimo',
      'rappi',
      'indriver',
    ],
  },
  {
    slug: 'transporte',
    keywords: [
      'uber',
      'didi',
      'taxi',
      'metro',
      'gasolina',
      'combustible',
      'peaje',
      'parqueadero',
      'estacionamiento',
    ],
  },
  {
    slug: 'servicios',
    keywords: [
      'epm',
      'acueducto',
      'energia',
      'gas natural',
      'internet',
      'claro',
      'movistar',
      'tigo',
      'factura de servicios',
    ],
  },
  {
    slug: 'recreacion',
    keywords: [
      'cine',
      'cinecolombia',
      'procinal',
      'boleta',
      'teatro',
      'parque',
      'entretenimiento',
      'spotify',
      'netflix',
    ],
  },
  {
    slug: 'marketing',
    keywords: [
      'meta ads',
      'facebook',
      'instagram',
      'publicidad',
      'volantes',
      'tarjetas',
      'impresion',
      'canva',
    ],
  },
  {
    slug: 'mercado-hogar',
    keywords: [
      'exito',
      'carulla',
      'jumbo',
      'd1',
      'ara',
      'euro',
      'olimpica',
      'supermercado',
      'fruver',
      'mercado',
    ],
  },
];

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (year < 2000 || year > 2099 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const d = new Date(Date.UTC(year, month - 1, day));
  return (
    d.getUTCFullYear() === year &&
    d.getUTCMonth() === month - 1 &&
    d.getUTCDate() === day
  );
}

function toYmd(year: number, month: number, day: number): string | null {
  const fullYear = year < 100 ? 2000 + year : year;
  if (!isValidCalendarDate(fullYear, month, day)) {
    return null;
  }
  return `${fullYear}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function parseMoneyToken(
  token: string,
  currency: CurrencyCode,
): number | null {
  const cleaned = token.replace(/[^\d.,]/g, '');
  if (!cleaned) return null;

  const { decimals } = CURRENCY_CONFIGS[currency];
  if (decimals === 0) {
    // Manejar decimales explícitos tipo 45.800,00 o 45,800.00 sin inflar x100.
    const trailingZeroDecimals = /^([\d.,]+)[.,]00$/.exec(cleaned);
    const basePart = trailingZeroDecimals ? trailingZeroDecimals[1] : cleaned;
    const digits = basePart.replace(/[.,]/g, '');
    const value = Number.parseInt(digits, 10);
    return Number.isFinite(value) && value > 0 ? value : null;
  }

  const normalized = cleaned.replace(/,/g, '.');
  const num = Number.parseFloat(normalized);
  if (!Number.isFinite(num) || num <= 0) return null;
  return Math.round(num * Math.pow(10, decimals));
}

function extractAmountMatches(
  line: string,
  currency: CurrencyCode,
): number[] {
  const matches = line.match(/(?:\$\s*)?\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{2})?|\$\s*\d+(?:[.,]\d{2})?|\b\d{4,9}\b/g);
  if (!matches) return [];

  const values: number[] = [];
  for (const raw of matches) {
    // Evitar confundir NITs largos o teléfonos (10+ dígitos sin separador)
    const pureDigits = raw.replace(/\D/g, '');
    if (pureDigits.length > 9 && !raw.includes('$')) {
      continue;
    }
    const parsed = parseMoneyToken(raw, currency);
    if (parsed !== null && parsed > 0) {
      values.push(parsed);
    }
  }
  return values;
}

function extractMerchant(lines: string[]): ExtractedField<string> | undefined {
  const skipRegex =
    /^(nit|rut|factura|recibo|fecha|hora|tel|telefono|cel|regimen|pos|caja|cajero|cliente|documento|resolucion|autorizacion|ticket|orden|www\.|http)/i;

  for (const raw of lines.slice(0, 6)) {
    const line = raw.trim();
    if (line.length < 3) continue;
    if (skipRegex.test(normalizeText(line))) continue;
    if (/^[\d\s\-./:$]+$/.test(line)) continue;
    return {
      value: line.slice(0, 80),
      confidence: 'medium',
    };
  }
  return undefined;
}

function extractDate(text: string): ExtractedField<string> | undefined {
  // 1. YYYY-MM-DD o YYYY/MM/DD
  const isoMatch = /\b(20\d{2})[/-](\d{1,2})[/-](\d{1,2})\b/.exec(text);
  if (isoMatch) {
    const ymd = toYmd(
      Number(isoMatch[1]),
      Number(isoMatch[2]),
      Number(isoMatch[3]),
    );
    if (ymd) return { value: ymd, confidence: 'high' };
  }

  // 2. DD/MM/YYYY o DD-MM-YYYY o DD/MM/YY
  const dmyMatch = /\b(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})\b/.exec(text);
  if (dmyMatch) {
    const ymd = toYmd(
      Number(dmyMatch[3]),
      Number(dmyMatch[2]),
      Number(dmyMatch[1]),
    );
    if (ymd) return { value: ymd, confidence: 'high' };
  }

  // 3. DD/MES/YYYY o DD DIC 2026
  const textMonthMatch =
    /\b(\d{1,2})[\s/-]+([a-zA-Z]{3,10})[\s/-]+(\d{2,4})\b/i.exec(text);
  if (textMonthMatch) {
    const monthKey = normalizeText(textMonthMatch[2]);
    const monthNum = SPANISH_MONTHS[monthKey];
    if (monthNum) {
      const ymd = toYmd(
        Number(textMonthMatch[3]),
        monthNum,
        Number(textMonthMatch[1]),
      );
      if (ymd) return { value: ymd, confidence: 'high' };
    }
  }

  return undefined;
}

function extractTotal(
  lines: string[],
  currency: CurrencyCode,
): ExtractedField<number> | undefined {
  const highPriorityRegex =
    /(total\s*a\s*pagar|gran\s*total|total\s*neto|valor\s*total|neto\s*a\s*pagar|total\s*factura|total\s*compra)/i;
  const standardTotalRegex = /\btotal\b/i;
  const excludeTotalRegex = /(subtotal|sub-total|total\s*iva|total\s*imp|total\s*items|total\s*productos|total\s*ahorro)/i;

  for (let i = lines.length - 1; i >= 0; i -= 1) {
    const line = lines[i];
    if (highPriorityRegex.test(line)) {
      const amounts = extractAmountMatches(line, currency);
      if (amounts.length > 0) {
        return { value: amounts[amounts.length - 1], confidence: 'high' };
      }
    }
  }

  for (let i = lines.length - 1; i >= 0; i -= 1) {
    const line = lines[i];
    if (standardTotalRegex.test(line) && !excludeTotalRegex.test(line)) {
      const amounts = extractAmountMatches(line, currency);
      if (amounts.length > 0) {
        return { value: amounts[amounts.length - 1], confidence: 'medium' };
      }
    }
  }

  // Fallback: mayor monto plausible excluyendo líneas de NIT o códigos
  let maxAmount = 0;
  for (const line of lines) {
    if (/\b(nit|tel|cel|factura|resolucion|efectivo|cambio|devuelta)\b/i.test(line)) {
      continue;
    }
    const amounts = extractAmountMatches(line, currency);
    for (const amount of amounts) {
      if (amount > maxAmount && amount <= 100_000_000) {
        maxAmount = amount;
      }
    }
  }

  if (maxAmount > 0) {
    return { value: maxAmount, confidence: 'low' };
  }

  return undefined;
}

function extractTax(
  lines: string[],
  currency: CurrencyCode,
): ExtractedField<number> | undefined {
  const taxRegex = /\b(iva|impoconsumo|impuesto|inc)\b/i;
  for (const line of lines) {
    if (taxRegex.test(line)) {
      const amounts = extractAmountMatches(line, currency);
      if (amounts.length > 0) {
        return { value: amounts[amounts.length - 1], confidence: 'medium' };
      }
    }
  }
  return undefined;
}

function suggestCategory(
  rawText: string,
  categories: ReadonlyArray<ReceiptCategoryHint>,
): ExtractedField<string> | undefined {
  const normalized = normalizeText(rawText);
  const availableSlugs = new Set(categories.map((c) => c.slug));

  for (const entry of CATEGORY_KEYWORDS) {
    if (!availableSlugs.has(entry.slug)) continue;
    for (const kw of entry.keywords) {
      if (normalized.includes(kw)) {
        return { value: entry.slug, confidence: 'medium' };
      }
    }
  }

  return undefined;
}

function extractItems(
  lines: string[],
  currency: CurrencyCode,
): ExpenseItemLine[] {
  const stopRegex = /(subtotal|total|iva|impoconsumo|efectivo|cambio|pago|tarjeta)/i;
  const headerRegex = /^(nit|rut|factura|fecha|hora|tel|cajero|cant|descripcion)/i;
  const itemRegex = /^(.{3,45}?)\s+(?:\$\s*)?([\d.,]{3,14})$/;
  const items: ExpenseItemLine[] = [];

  for (const raw of lines) {
    const line = raw.trim();
    if (stopRegex.test(line)) break;
    if (headerRegex.test(line)) continue;

    const match = itemRegex.exec(line);
    if (!match) continue;

    const price = parseMoneyToken(match[2], currency);
    const desc = match[1].trim();
    if (price !== null && price > 0 && desc.length >= 2) {
      items.push({
        description: desc,
        totalPriceMinor: price,
      });
    }
  }

  return items.slice(0, 25);
}

/**
 * Parser heurístico puro para texto OCR crudo de facturas y tirillas térmicas.
 */
export function parseReceiptText(
  rawText: string,
  categories: ReadonlyArray<ReceiptCategoryHint>,
  baseCurrency: CurrencyCode = 'COP',
  engine: 'tesseract' | 'manual_fallback' = 'tesseract',
): ReceiptExtractionResult {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    return {
      engine: 'manual_fallback',
      overallConfidence: 'low',
      items: [],
      rawText,
      errorMessage: 'No se detectó texto legible en la imagen.',
    };
  }

  const merchant = extractMerchant(lines);
  const occurredOn = extractDate(rawText);
  const totalAmountMinor = extractTotal(lines, baseCurrency);
  const taxAmountMinor = extractTax(lines, baseCurrency);
  const suggestedCategorySlug = suggestCategory(rawText, categories);
  const items = extractItems(lines, baseCurrency);

  let overallConfidence: FieldConfidence = 'low';
  if (totalAmountMinor?.confidence === 'high' && (occurredOn || merchant)) {
    overallConfidence = 'high';
  } else if (totalAmountMinor && (occurredOn || merchant)) {
    overallConfidence = 'medium';
  }

  return {
    engine,
    overallConfidence,
    merchant,
    occurredOn,
    totalAmountMinor,
    taxAmountMinor,
    currency: { value: baseCurrency, confidence: 'medium' },
    suggestedCategorySlug,
    items,
    rawText,
  };
}
