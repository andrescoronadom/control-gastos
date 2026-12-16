import { parseMoneyToken, parseReceiptText } from '../../infrastructure/ocr/heuristic-parser';
import type { CurrencyCode } from '../models/common';
import type {
  PdfImportExtraction,
  PdfParsedMovement,
} from '../ports/pdf-importer';
import type { ReceiptCategoryHint } from '../ports/receipt-extractor';
import { createId } from './id';
import { todayYmd } from './period';
import { normalizeText } from './text';

const SUMMARY_LINE_REGEX =
  /\b(saldo\s+anterior|saldo\s+total|pago\s+minimo|total\s+a\s+pagar|nuevo\s+saldo|cupo\s+disponible|subtotal|total\s+movimientos|total\s+cargos)\b/i;

function parseStatementDateToken(
  token: string,
  fallbackYear: number,
): string | null {
  const iso = /^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/.exec(token.trim());
  if (iso) {
    return `${iso[1]}-${iso[2].padStart(2, '0')}-${iso[3].padStart(2, '0')}`;
  }
  const dmyFull = /^(\d{1,2})[/-](\d{1,2})[/-](20\d{2}|\d{2})$/.exec(
    token.trim(),
  );
  if (dmyFull) {
    const year =
      dmyFull[3].length === 2 ? `20${dmyFull[3]}` : dmyFull[3];
    return `${year}-${dmyFull[2].padStart(2, '0')}-${dmyFull[1].padStart(2, '0')}`;
  }
  const dmyShort = /^(\d{1,2})[/-](\d{1,2})$/.exec(token.trim());
  if (dmyShort) {
    return `${fallbackYear}-${dmyShort[2].padStart(2, '0')}-${dmyShort[1].padStart(2, '0')}`;
  }
  return null;
}

export interface PdfCategoryHint extends ReceiptCategoryHint {
  id?: string;
}

function guessCategoryId(
  description: string,
  categories: ReadonlyArray<PdfCategoryHint>,
): string | undefined {
  const parsed = parseReceiptText(description, categories, 'COP');
  if (parsed.suggestedCategorySlug?.value) {
    const bySlug = categories.find(
      (c) => c.slug === parsed.suggestedCategorySlug?.value,
    );
    return bySlug?.id ?? bySlug?.slug;
  }
  const norm = normalizeText(description);
  const byName = categories.find((c) => norm.includes(normalizeText(c.name)));
  return byName?.id ?? byName?.slug;
}

/**
 * Analiza texto extraído de un PDF en cliente y decide si corresponde a:
 * - un extracto con múltiples movimientos (`statement_batch`),
 * - una factura o comprobante único (`single_receipt`), o
 * - un PDF escaneado/sin texto legible que requiere fallback a OCR (`image_fallback_needed`).
 */
export function parsePdfStatementText(
  rawText: string,
  options: {
    pageCount?: number;
    currency?: CurrencyCode;
    categories?: ReadonlyArray<PdfCategoryHint>;
    today?: string;
  } = {},
): PdfImportExtraction {
  const {
    pageCount = 1,
    currency = 'COP',
    categories = [],
    today = todayYmd(),
  } = options;

  const trimmed = rawText.trim();
  const alnumCount = trimmed.replace(/[^a-zA-Z0-9]/g, '').length;
  if (alnumCount < 40) {
    return {
      mode: 'image_fallback_needed',
      pageCount,
      movements: [],
      rawText,
      warningMessage:
        'El PDF no contiene texto seleccionable suficiente (parece un escaneo o imagen).',
    };
  }

  const lines = trimmed
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  const fallbackYear = Number(today.slice(0, 4));
  const rowRegex =
    /^(\d{4}[/-]\d{1,2}[/-]\d{1,2}|\d{1,2}[/-]\d{1,2}(?:[/-](?:20)?\d{2})?)\s+(.{2,90}?)\s+([+-]?\s*(?:\$\s*)?(?:\d{1,3}(?:[.,]\d{3})+|\d{3,9})(?:[.,]\d{2})?)$/;

  const batchMovements: PdfParsedMovement[] = [];
  for (const line of lines) {
    if (SUMMARY_LINE_REGEX.test(normalizeText(line))) {
      continue;
    }
    const match = rowRegex.exec(line);
    if (!match) continue;

    const occurredOn = parseStatementDateToken(match[1], fallbackYear);
    if (!occurredOn) continue;

    const description = match[2].trim();
    const rawAmount = match[3].trim();
    const isIncome =
      rawAmount.startsWith('+') ||
      /\b(abono|pago recibido|transferencia recibida|nomina|sueldo)\b/i.test(
        normalizeText(description),
      );
    const amountMinor = parseMoneyToken(rawAmount, currency);
    if (!amountMinor || amountMinor <= 0) continue;

    batchMovements.push({
      tempId: createId(),
      occurredOn,
      description: description.slice(0, 80),
      amountMinor,
      kind: isIncome ? 'income' : 'expense',
      paymentMethod: isIncome ? 'transfer' : 'credit_card',
      suggestedCategoryId: !isIncome
        ? guessCategoryId(description, categories)
        : undefined,
    });
  }

  if (batchMovements.length >= 2) {
    return {
      mode: 'statement_batch',
      pageCount,
      movements: batchMovements,
      rawText,
    };
  }

  // Intentar interpretar como factura o comprobante único usando heuristic-parser
  const receipt = parseReceiptText(rawText, categories, currency);
  if (receipt.totalAmountMinor?.value) {
    const matchedCat = receipt.suggestedCategorySlug?.value
      ? categories.find((c) => c.slug === receipt.suggestedCategorySlug?.value)
      : undefined;
    const suggestedCategoryId = matchedCat?.id ?? matchedCat?.slug;
    return {
      mode: 'single_receipt',
      pageCount,
      rawText,
      movements: [
        {
          tempId: createId(),
          occurredOn: receipt.occurredOn?.value ?? today,
          description: receipt.merchant?.value ?? 'Comprobante PDF',
          amountMinor: receipt.totalAmountMinor.value,
          taxAmountMinor: receipt.taxAmountMinor?.value,
          kind: 'expense',
          paymentMethod: receipt.paymentMethod?.value ?? 'transfer',
          suggestedCategoryId,
        },
      ],
    };
  }

  return {
    mode: 'image_fallback_needed',
    pageCount,
    movements: [],
    rawText,
    warningMessage:
      'No logramos identificar montos claros en el texto del PDF. Puedes escanear la primera página como imagen.',
  };
}
