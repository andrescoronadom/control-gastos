import type { CurrencyCode, PaymentMethod } from '../../domain/models/common';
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
      'farmacias',
      'drogueria',
      'cruz verde',
      'cafam',
      'pasteur',
      'locatel',
      'la rebaja',
      'colsubsidio',
      'audifarma',
      'botica',
      'medicamento',
      'medicamentos',
      'medicina',
      'capsula',
      'capsulas',
      'tableta',
      'tabletas',
      'vitamina',
      'silimarina',
      'acetaminofen',
      'ibuprofeno',
      'jarabe',
      'salud',
      'clinica',
      'laboratorio',
      'optica',
      'odontologia',
      'receta',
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

function compactOcrMoneySpaces(text: string): string {
  return text.replace(/(\d{1,3})([.,])\s+(?=\d{3}(?:\D|$))/g, '$1$2');
}

export function parseMoneyToken(
  token: string,
  currency: CurrencyCode,
): number | null {
  const compact = token.replace(/\s+/g, '');
  const cleaned = compact.replace(/[^\d.,]/g, '');
  if (!cleaned) return null;

  const { decimals } = CURRENCY_CONFIGS[currency];
  if (decimals === 0) {
    // Manejar decimales explícitos de 2 dígitos (ej. 45.800,00 / 45,800.00 / 1250.50) sin inflar x100,
    // preservando miles como 53,667 o 53.667.
    let basePart = cleaned;
    if (!/[.,]\d{3}$/.test(cleaned) && /^([\d.,]+)[.,](\d{2})$/.test(cleaned)) {
      basePart = cleaned.replace(/[.,]\d{2}$/, '');
    }
    const digits = basePart.replace(/[.,]/g, '');
    const value = Number.parseInt(digits, 10);
    return Number.isFinite(value) && value >= 0 ? value : null;
  }

  let normalized = cleaned;
  if (/^\d{1,3}(?:,\d{3})+\.\d{1,2}$/.test(cleaned)) {
    normalized = cleaned.replace(/,/g, '');
  } else if (/^\d{1,3}(?:\.\d{3})+,\d{1,2}$/.test(cleaned)) {
    normalized = cleaned.replace(/\./g, '').replace(',', '.');
  } else if (/^\d{1,3}(?:[.,]\d{3})+$/.test(cleaned)) {
    normalized = cleaned.replace(/[.,]/g, '');
  } else {
    normalized = cleaned.replace(/,/g, '.');
  }

  const num = Number.parseFloat(normalized);
  if (!Number.isFinite(num) || num < 0) return null;
  return Math.round(num * Math.pow(10, decimals));
}

function stripNonMoneyIds(line: string): string {
  return line
    .replace(/\b\d{6,10}-\d\b/g, ' ') // NITs con dígito de verificación
    .replace(/\b\d{4,8}-[A-Za-z0-9]{2,}\b/g, ' ') // Códigos de producto tipo 081864-SILIMARINA
    .replace(/\b(?:3\d{9}|60\d{8})\b/g, ' '); // Celulares y fijos Colombia
}

function extractAmountMatches(
  line: string,
  currency: CurrencyCode,
  options: { allowSmall?: boolean } = {},
): number[] {
  const prepared = compactOcrMoneySpaces(stripNonMoneyIds(line));
  const pattern = options.allowSmall
    ? /(?:\$\s*)?\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{2})?|\$\s*\d+(?:[.,]\d{2})?|\b\d{1,9}\b/g
    : /(?:\$\s*)?\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{2})?|\$\s*\d+(?:[.,]\d{2})?|\b\d{4,9}\b/g;

  const matches = prepared.match(pattern);
  if (!matches) return [];

  const values: number[] = [];
  for (const raw of matches) {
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

function isKeyboardOrUiNoise(line: string): boolean {
  const trimmed = line.trim();
  const alphaCount = (trimmed.match(/[a-zA-Z]/g) ?? []).length;
  if (alphaCount < 3) return true;
  if (/^(?:esc|f\d{1,2}|tab|shift|ctrl|alt)(?:\s+(?:esc|f\d{1,2}|tab|shift|ctrl|alt|\$|\d))+$/i.test(trimmed)) {
    return true;
  }
  if (/^(?:[a-zA-Z0-9$#]{1,2}\s+){1,}[a-zA-Z0-9$#]{1,2}$/.test(trimmed)) {
    return true;
  }
  return false;
}

function extractMerchant(lines: string[]): ExtractedField<string> | undefined {
  const skipRegex =
    /^(nit|rut|factura|fact\b|recibo|fecha|hora|tel|telefono|cel|regimen|pos\b|caja|cajero|cliente|documento|resolucion|res\b|autorizacion|aut\b|autoretenedores|retenedores|responsable|grandes\s+contribuyentes|hasta\b|de:\s*|vendedor|secuencia|datos\s+del|ticket|orden|carrera|calle|cra\b|cl\b|av\b|avenida|diagonal|transversal|local\b|www\.|http)/i;

  for (const raw of lines.slice(0, 14)) {
    const line = raw.replace(/^[^a-zA-Z0-9]+|[^a-zA-Z0-9.)]+$/g, '').trim();
    if (line.length < 3) continue;
    if (isKeyboardOrUiNoise(line)) continue;
    if (/^[\d\s\-./:$]+$/.test(line)) continue;
    if (skipRegex.test(normalizeText(line))) continue;
    return {
      value: line.slice(0, 80),
      confidence: 'medium',
    };
  }
  return undefined;
}

interface DateCandidate {
  ymd: string;
  score: number;
  confidence: FieldConfidence;
}

function findDatesInLine(line: string): string[] {
  const found: string[] = [];

  // 1. YYYY-MM-DD o YYYY/MM/DD
  const isoRegex = /\b(20\d{2})[./-](\d{1,2})[./-](\d{1,2})\b/g;
  for (const m of line.matchAll(isoRegex)) {
    const ymd = toYmd(Number(m[1]), Number(m[2]), Number(m[3]));
    if (ymd) found.push(ymd);
  }

  // 2. DD/MM/YYYY, DD-MM-YYYY, DD.MM.YYYY o DD/MM/YY
  const dmyRegex = /\b(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})\b/g;
  for (const m of line.matchAll(dmyRegex)) {
    const ymd = toYmd(Number(m[3]), Number(m[2]), Number(m[1]));
    if (ymd) found.push(ymd);
  }

  // 3. DD/MES/YYYY o DD DIC 2026
  const textMonthRegex =
    /\b(\d{1,2})[\s/-]+([a-zA-Z]{3,10})[\s/-]+(\d{2,4})\b/gi;
  for (const m of line.matchAll(textMonthRegex)) {
    const monthKey = normalizeText(m[2]);
    const monthNum = SPANISH_MONTHS[monthKey];
    if (monthNum) {
      const ymd = toYmd(Number(m[3]), monthNum, Number(m[1]));
      if (ymd) found.push(ymd);
    }
  }

  return found;
}

function extractDate(
  lines: string[],
  rawText: string,
): ExtractedField<string> | undefined {
  const excludedLineRegex =
    /(fecha\s*inicio|\binicio\b|\bhasta\b|vigencia|vigente|vencimiento|\bvence\b|resolucion|\bres\b|autorizacion|aut\s*fact|autoretenedores|habilitacion|numeracion)/i;
  const purchaseLabelRegex =
    /\b(fecha(?:\s*(?:de\s*)?(?:compra|venta|factura|emision|expedicion))?|emision|expedicion|fec)\b/i;
  const timeRegex = /\b\d{1,2}:\d{2}(?::\d{2})?\b/;

  const candidates: DateCandidate[] = [];

  for (const line of lines) {
    const norm = normalizeText(line);
    const dates = findDatesInLine(line);
    if (dates.length === 0) continue;

    const isExcluded = excludedLineRegex.test(norm);
    const hasPurchaseLabel = purchaseLabelRegex.test(norm);
    const hasTime = timeRegex.test(line);

    for (const ymd of dates) {
      if (isExcluded) {
        candidates.push({ ymd, score: 1, confidence: 'low' });
      } else if (hasPurchaseLabel && hasTime) {
        candidates.push({ ymd, score: 100, confidence: 'high' });
      } else if (hasPurchaseLabel) {
        candidates.push({ ymd, score: 85, confidence: 'high' });
      } else if (hasTime) {
        candidates.push({ ymd, score: 70, confidence: 'high' });
      } else if (Number(ymd.slice(0, 4)) >= 2020) {
        candidates.push({ ymd, score: 50, confidence: 'medium' });
      } else {
        candidates.push({ ymd, score: 20, confidence: 'low' });
      }
    }
  }

  if (candidates.length > 0) {
    candidates.sort((a, b) => b.score - a.score);
    const best = candidates[0];
    return { value: best.ymd, confidence: best.confidence };
  }

  const fallbackDates = findDatesInLine(rawText);
  if (fallbackDates.length > 0) {
    return { value: fallbackDates[0], confidence: 'medium' };
  }
  return undefined;
}

function getLineOrNextAmounts(
  lines: string[],
  index: number,
  currency: CurrencyCode,
  allowSmall = false,
): number[] {
  const own = extractAmountMatches(lines[index], currency, { allowSmall });
  if (own.length > 0) return own;
  if (index + 1 < lines.length) {
    return extractAmountMatches(lines[index + 1], currency, { allowSmall });
  }
  return [];
}

function extractPaymentAmounts(
  lines: string[],
  currency: CurrencyCode,
): number[] {
  const paymentHintRegex =
    /(medio\s*(?:de\s*)?pago|valor\s*pagado|total\s*pagado|tarjeta\s*(?:de\s*)?debito|tarjeta\s*(?:de\s*)?credito|\bnequi\b|\bdaviplata\b|\bpse\b|\befectivo\b|transferencia)/i;
  const ignoreRegex = /(cambio|devuelta|forma\s*de\s*pago)/i;

  const found: number[] = [];
  for (let i = 0; i < lines.length; i += 1) {
    const norm = normalizeText(lines[i]);
    if (ignoreRegex.test(norm)) continue;
    if (paymentHintRegex.test(norm)) {
      const amounts = getLineOrNextAmounts(lines, i, currency);
      if (amounts.length > 0) {
        found.push(amounts[amounts.length - 1]);
      }
    }
  }
  return found;
}

function extractTotal(
  lines: string[],
  currency: CurrencyCode,
  items: ReadonlyArray<ExpenseItemLine>,
): ExtractedField<number> | undefined {
  const highPriorityRegex =
    /(t[o0]ta[l1]\s*(?:de\s*)?factura|t[o0]ta[l1]\s*a\s*pagar|gran\s*t[o0]ta[l1]|t[o0]ta[l1]\s*neto|valor\s*t[o0]ta[l1]|neto\s*a\s*pagar|t[o0]ta[l1]\s*compra|valor\s*a\s*pagar|t[o0]ta[l1]\s*general|t[o0]ta[l1]\s*venta)/i;
  const standardTotalRegex = /\bt[o0]ta[l1]\b/i;
  const excludeTotalRegex =
    /(subtotal|sub-total|t[o0]ta[l1]\s*iva|t[o0]ta[l1]\s*imp|t[o0]ta[l1]\s*items|t[o0]ta[l1]\s*productos|t[o0]ta[l1]\s*ahorro|t[o0]ta[l1]\s*descuento|t[o0]ta[l1]\s*base|t[o0]ta[l1]\s*unidades|t[o0]ta[l1]\s*cant|t[o0]ta[l1]\s*exent|t[o0]ta[l1]\s*excluid)/i;

  const paymentAmounts = extractPaymentAmounts(lines, currency);

  for (let i = lines.length - 1; i >= 0; i -= 1) {
    const norm = normalizeText(lines[i]);
    if (highPriorityRegex.test(norm)) {
      const amounts = getLineOrNextAmounts(lines, i, currency, true);
      if (amounts.length > 0) {
        return { value: amounts[amounts.length - 1], confidence: 'high' };
      }
    }
  }

  for (let i = lines.length - 1; i >= 0; i -= 1) {
    const norm = normalizeText(lines[i]);
    if (standardTotalRegex.test(norm) && !excludeTotalRegex.test(norm)) {
      const amounts = getLineOrNextAmounts(lines, i, currency, true);
      if (amounts.length > 0) {
        const candidate = amounts[amounts.length - 1];
        const corroborated = paymentAmounts.includes(candidate);
        return {
          value: candidate,
          confidence: corroborated ? 'high' : 'medium',
        };
      }
    }
  }

  if (paymentAmounts.length > 0) {
    return { value: paymentAmounts[0], confidence: 'medium' };
  }

  // Fallback final: mayor monto plausible excluyendo líneas no totales
  const fallbackSkipRegex =
    /\b(nit|rut|tel|telefono|cel|factura|fact|resolucion|res|aut|secuencia|cufe|cc|cedula|cliente|cambio|devuelta|v\.?uni|codigo|carrera|calle|cra|cl|local|apto|torre|excluidas|exentas)\b/i;

  let maxAmount = 0;
  for (const line of lines) {
    const norm = normalizeText(line);
    if (fallbackSkipRegex.test(norm)) continue;
    if (/\bde:\s*[a-z0-9]+\s+a:\s*[a-z0-9]+/i.test(norm)) continue;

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

  const itemsSum = items.reduce((sum, item) => sum + item.totalPriceMinor, 0);
  if (items.length >= 2 && itemsSum > 0) {
    return { value: itemsSum, confidence: 'low' };
  }

  return undefined;
}

function stripTaxRates(line: string): string {
  return line
    .replace(/\b\d{1,2}(?:[.,]\d+)?\s*%/g, ' ')
    .replace(
      /\b(?:iva|impoconsumo|impuesto|inc)\s*(?:de\s*:?\s*|al\s*|del\s*)?(?:19|16|10|8|5|4|0)\b/gi,
      ' ',
    );
}

function extractTax(
  lines: string[],
  currency: CurrencyCode,
  totalAmountMinor?: number,
): ExtractedField<number> | undefined {
  const ignoreTaxLineRegex =
    /(responsable\s*de\s*iva|no\s*responsable|retenedores?\s*de\s*iva|regimen|resumen\s*de\s*impuestos|descripcion|excluidas|exentas|sin\s*iva|discriminacion)/i;
  const totalTaxLineRegex =
    /\b(total\s*(?:de\s*)?(?:iva|impuestos?)|valor\s*iva)\b/i;
  const taxRowRegex = /\b(iva|impoconsumo|inc)\b/i;

  for (const line of lines) {
    const norm = normalizeText(line);
    if (ignoreTaxLineRegex.test(norm)) continue;
    if (totalTaxLineRegex.test(norm)) {
      const cleaned = stripTaxRates(line);
      const amounts = extractAmountMatches(cleaned, currency, {
        allowSmall: true,
      }).filter((v) => !totalAmountMinor || v < totalAmountMinor);
      if (amounts.length > 0) {
        return { value: amounts[amounts.length - 1], confidence: 'high' };
      }
    }
  }

  let summedTax = 0;
  let taxRowsMatched = 0;

  for (const line of lines) {
    const norm = normalizeText(line);
    if (ignoreTaxLineRegex.test(norm)) continue;
    if (!taxRowRegex.test(norm)) continue;

    const cleaned = stripTaxRates(line);
    const amounts = extractAmountMatches(cleaned, currency, {
      allowSmall: true,
    }).filter((v) => !totalAmountMinor || v < totalAmountMinor);

    if (amounts.length > 0) {
      // En tablas `DESCRIPCION | BASE | IMPUESTO`, el último monto de la fila corresponde al impuesto.
      const rowTax = amounts[amounts.length - 1];
      if (rowTax > 0) {
        summedTax += rowTax;
        taxRowsMatched += 1;
      }
    }
  }

  if (taxRowsMatched > 0 && summedTax > 0) {
    return {
      value: summedTax,
      confidence: taxRowsMatched >= 1 ? 'medium' : 'low',
    };
  }

  return undefined;
}

function matchPaymentMethodPattern(normText: string): PaymentMethod | undefined {
  if (
    /\b(tarjeta\s*(?:de\s*)?debito|t\.?\s*debito|debito|visa\s*debito|mastercard\s*debito|maestro)\b/.test(
      normText,
    )
  ) {
    return 'debit_card';
  }
  if (
    /\b(tarjeta\s*(?:de\s*)?credito|t\.?\s*credito|visa|mastercard|amex|american\s*express|diners)\b/.test(
      normText,
    )
  ) {
    return 'credit_card';
  }
  if (
    /\b(transferencia|nequi|daviplata|pse|bancolombia|qr|transfiya|bre-?b|movii|consignacion)\b/.test(
      normText,
    )
  ) {
    return 'transfer';
  }
  if (/\b(efectivo|cash|dinero\s*en\s*efectivo)\b/.test(normText)) {
    return 'cash';
  }
  return undefined;
}

function extractPaymentMethod(
  lines: string[],
): ExtractedField<PaymentMethod> | undefined {
  const labeledPaymentRegex =
    /(medio\s*(?:de\s*)?pago|medios\s*(?:de\s*)?pago|pagado\s*con|tipo\s*(?:de\s*)?pago|formas?\s*(?:de\s*)?pago)/i;

  for (let i = 0; i < lines.length; i += 1) {
    const normLine = normalizeText(lines[i]);
    if (!labeledPaymentRegex.test(normLine)) continue;

    // En facturas DIAN Colombia, `FORMA DE PAGO: CONTADO` indica contado vs crédito comercial, no efectivo.
    if (/^\s*forma\s*(?:de\s*)?pago\s*:?\s*contado\b/.test(normLine)) {
      continue;
    }

    const ownMethod = matchPaymentMethodPattern(normLine);
    if (ownMethod) {
      return { value: ownMethod, confidence: 'high' };
    }

    if (i + 1 < lines.length) {
      const nextNorm = normalizeText(lines[i + 1]);
      if (!/^\s*forma\s*(?:de\s*)?pago\s*:?\s*contado\b/.test(nextNorm)) {
        const nextMethod = matchPaymentMethodPattern(nextNorm);
        if (nextMethod) {
          return { value: nextMethod, confidence: 'high' };
        }
      }
    }
  }

  for (let i = lines.length - 1; i >= 0; i -= 1) {
    const normLine = normalizeText(lines[i]);
    if (/\b(forma\s*de\s*pago\s*:?\s*contado|nota\s*credito)\b/.test(normLine)) {
      continue;
    }
    const method = matchPaymentMethodPattern(normLine);
    if (method) {
      return { value: method, confidence: 'medium' };
    }
  }

  return undefined;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function countKeywordHits(textNorm: string, keyword: string): number {
  const pattern = new RegExp(`\\b${escapeRegex(keyword)}\\b`, 'g');
  return (textNorm.match(pattern) ?? []).length;
}

function suggestCategory(
  lines: string[],
  rawText: string,
  merchantName: string | undefined,
  categories: ReadonlyArray<ReceiptCategoryHint>,
): ExtractedField<string> | undefined {
  const availableSlugs = new Set(categories.map((c) => c.slug));
  const headerText = normalizeText(
    [merchantName ?? '', ...lines.slice(0, 8), ...lines.filter((l) => /www\./i.test(l))].join(' '),
  );
  const fullText = normalizeText(rawText);

  let bestSlug: string | undefined;
  let bestScore = 0;

  for (const entry of CATEGORY_KEYWORDS) {
    if (!availableSlugs.has(entry.slug)) continue;

    let score = 0;
    for (const kw of entry.keywords) {
      const headerHits = countKeywordHits(headerText, kw);
      const bodyHits = countKeywordHits(fullText, kw);
      if (headerHits > 0) {
        score += 3;
      } else if (bodyHits > 0) {
        score += 1;
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestSlug = entry.slug;
    }
  }

  if (bestSlug && bestScore > 0) {
    return {
      value: bestSlug,
      confidence: bestScore >= 3 ? 'high' : 'medium',
    };
  }

  return undefined;
}

function extractItems(
  lines: string[],
  currency: CurrencyCode,
): ExpenseItemLine[] {
  const stopRegex =
    /^[\s-]*(subtotal|sub-total|\[?\s*total\s*de\s*factura|total\s*a\s*pagar|total\s*:|\[?\s*formas?\s*de\s*pago|medio\s*de\s*pago|\[?\s*resumen\s*de\s*impuestos|cambio\s*:|devuelta)/i;
  const headerRegex =
    /^(nit|rut|factura|fact\b|fecha|hora|tel|telefono|cel|cajero|vendedor|secuencia|cant|descripcion|codigo-?nombre|v\.?\s*uni|responsable|grandes\s+contribuyentes|autoretenedores|retenedores|aut\s+fact|hasta\b|de:\s*)/i;
  const singleLineItemRegex = /^(.{3,55}?)\s+(?:\$\s*)?([\d.,\s]{3,16})$/;
  const posCodePrefixRegex = /^\d{4,8}\s*[-–]\s*(.+)$/;
  const posNumericRowRegex = /^[\d.,\s$]+$/;

  const items: ExpenseItemLine[] = [];

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i].trim();
    const norm = normalizeText(line);

    if (i > 4 && stopRegex.test(norm)) break;
    if (headerRegex.test(norm)) continue;
    if (isKeyboardOrUiNoise(line)) continue;

    // 1. Formato POS colombiano: línea con código+descripción (posiblemente partida en 2 líneas)
    // seguida de una línea puramente numérica (ej. `39,585  1  0  0  39,585`).
    const codeMatch = posCodePrefixRegex.exec(line);
    if (codeMatch) {
      let description = codeMatch[1].trim();
      let numericIdx = -1;

      if (i + 1 < lines.length) {
        const next1 = lines[i + 1].trim();
        if (posNumericRowRegex.test(next1)) {
          numericIdx = i + 1;
        } else if (
          i + 2 < lines.length &&
          !/^\d{4,8}\s*[-–]/.test(next1) &&
          !stopRegex.test(normalizeText(next1)) &&
          posNumericRowRegex.test(lines[i + 2].trim())
        ) {
          description = `${description}${next1.length <= 16 ? '' : ' '}${next1}`.trim();
          numericIdx = i + 2;
        }
      }

      if (numericIdx !== -1) {
        const amounts = extractAmountMatches(lines[numericIdx], currency, {
          allowSmall: true,
        });
        if (amounts.length > 0 && description.length >= 2) {
          items.push({
            description: description.slice(0, 80),
            totalPriceMinor: amounts[amounts.length - 1],
          });
          i = numericIdx;
          continue;
        }
      }
    }

    // 2. Formato clásico de una sola línea: `Pan tajado 8.500`
    const match = singleLineItemRegex.exec(line);
    if (!match) continue;

    const price = parseMoneyToken(match[2], currency);
    const desc = match[1].trim();
    if (price !== null && price > 0 && desc.length >= 2 && /[a-zA-Z]/.test(desc)) {
      items.push({
        description: desc.slice(0, 80),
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
  const occurredOn = extractDate(lines, rawText);
  const items = extractItems(lines, baseCurrency);
  const totalAmountMinor = extractTotal(lines, baseCurrency, items);
  const taxAmountMinor = extractTax(lines, baseCurrency, totalAmountMinor?.value);
  const paymentMethod = extractPaymentMethod(lines);
  const suggestedCategorySlug = suggestCategory(
    lines,
    rawText,
    merchant?.value,
    categories,
  );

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
    paymentMethod,
    items,
    rawText,
  };
}
