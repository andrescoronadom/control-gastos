import { describe, expect, it } from 'vitest';
import type { ReceiptCategoryHint } from '../../domain/ports/receipt-extractor';
import { parseReceiptText } from './heuristic-parser';

const CATEGORIES: ReceiptCategoryHint[] = [
  { slug: 'restaurante', name: 'Restaurante' },
  { slug: 'medicamentos', name: 'Medicamentos' },
  { slug: 'mercado-hogar', name: 'Mercado / Hogar' },
  { slug: 'insumos', name: 'Insumos / Materia Prima' },
  { slug: 'otros', name: 'Otros' },
];

describe('heuristic-parser', () => {
  it('extrae comercio, fecha, IVA, ítems, categoría y total a pagar de una tirilla colombiana', () => {
    const receiptText = [
      'NIT 900123456-7',
      'SUPERMERCADO LA ECONOMIA',
      'Fecha: 10/12/2026',
      'Pan tajado 8.500',
      'Leche entera 12.300',
      'Subtotal 38.487',
      'IVA 19% 7.313',
      'TOTAL A PAGAR $ 45.800',
      'Efectivo 50.000',
    ].join('\n');

    const result = parseReceiptText(receiptText, CATEGORIES, 'COP');
    expect(result.merchant?.value).toBe('SUPERMERCADO LA ECONOMIA');
    expect(result.occurredOn?.value).toBe('2026-12-10');
    expect(result.totalAmountMinor?.value).toBe(45800);
    expect(result.totalAmountMinor?.confidence).toBe('high');
    expect(result.taxAmountMinor?.value).toBe(7313);
    expect(result.suggestedCategorySlug?.value).toBe('mercado-hogar');
    expect(result.items.length).toBeGreaterThanOrEqual(2);
  });

  it('reconoce fechas con mes en español y sugiere medicamentos en droguerías', () => {
    const text = [
      'DROGUERIA CRUZ VERDE',
      '12 DIC 2026',
      'Acetaminofen 500mg 18.000',
      'TOTAL $ 18.000',
    ].join('\n');

    const result = parseReceiptText(text, CATEGORIES, 'COP');
    expect(result.occurredOn?.value).toBe('2026-12-12');
    expect(result.suggestedCategorySlug?.value).toBe('medicamentos');
    expect(result.totalAmountMinor?.value).toBe(18000);
  });

  it('sugiere insumos para compras de repostería y usa fallback low sin palabra TOTAL', () => {
    const text = [
      'DISTRIBUIDORA EL CACAO',
      'Harina de trigo 25.000',
      'Mantequilla sin sal 34.500',
    ].join('\n');

    const result = parseReceiptText(text, CATEGORIES, 'COP');
    expect(result.suggestedCategorySlug?.value).toBe('insumos');
    expect(result.totalAmountMinor?.value).toBe(34500);
    expect(result.totalAmountMinor?.confidence).toBe('low');
  });
});
