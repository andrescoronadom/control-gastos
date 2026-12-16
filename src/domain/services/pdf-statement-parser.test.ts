import { describe, expect, it } from 'vitest';
import { parsePdfStatementText } from './pdf-statement-parser';

const CATEGORIES = [
  { id: 'cat-rest', slug: 'restaurante', name: 'Restaurante' },
  { id: 'cat-trans', slug: 'transporte', name: 'Transporte' },
  { id: 'cat-merc', slug: 'mercado-hogar', name: 'Mercado / Hogar' },
  { id: 'cat-med', slug: 'medicamentos', name: 'Medicamentos' },
];

describe('pdf-statement-parser', () => {
  it('detecta extracto tabular (statement_batch) e ignora líneas de totales', () => {
    const raw = `
      EXTRACTO TARJETA CREDITO DICIEMBRE 2026
      SALDO ANTERIOR $ 500.000
      10/12/2026 JUAN VALDEZ CAFE $ 18.500
      12/12/2026 UBER TRIP COL $ 24.000
      14/12/2026 EXITO ENVIGADO $ 135.200
      TOTAL A PAGAR $ 177.700
    `;

    const res = parsePdfStatementText(raw, {
      pageCount: 2,
      categories: CATEGORIES,
      today: '2026-12-15',
    });

    expect(res.mode).toBe('statement_batch');
    expect(res.movements).toHaveLength(3);
    expect(res.movements[0]).toMatchObject({
      occurredOn: '2026-12-10',
      description: 'JUAN VALDEZ CAFE',
      amountMinor: 18500,
      suggestedCategoryId: 'cat-rest',
    });
    expect(res.movements[1].suggestedCategoryId).toBe('cat-trans');
    expect(res.movements[2].suggestedCategoryId).toBe('cat-merc');
  });

  it('detecta factura o comprobante único (single_receipt)', () => {
    const raw = `
      DROGUERIA PASTEUR S.A.S
      NIT 890.123.456-1
      Fecha: 2026-12-14
      Acetaminofen x 10   12.000
      TOTAL A PAGAR $ 42.500
    `;

    const res = parsePdfStatementText(raw, {
      pageCount: 1,
      categories: CATEGORIES,
      today: '2026-12-15',
    });

    expect(res.mode).toBe('single_receipt');
    expect(res.movements).toHaveLength(1);
    expect(res.movements[0].amountMinor).toBe(42500);
    expect(res.movements[0].occurredOn).toBe('2026-12-14');
    expect(res.movements[0].description).toContain('DROGUERIA PASTEUR');
  });

  it('pide fallback de imagen cuando el texto extraído es escaso', () => {
    const res = parsePdfStatementText('  123  ', { pageCount: 1 });
    expect(res.mode).toBe('image_fallback_needed');
    expect(res.movements).toHaveLength(0);
    expect(res.warningMessage).toBeTruthy();
  });

  it('extrae total, fecha de compra, IVA, categoría y método de pago en factura electrónica única', () => {
    const raw = [
      'DISTRIBUIDORA PASTEUR',
      '890941663-1',
      'FECHA INICIO 12-08-2026',
      'HASTA 11-02-2028',
      'FECHA: 15-12-2026 13:33',
      'TOTAL: 53,667',
      'MEDIO DE PAGO: TARJETA DEBITO',
      'FORMA DE PAGO: CONTADO',
      'IVA DE: 19  267  51',
    ].join('\n');

    const res = parsePdfStatementText(raw, {
      pageCount: 1,
      categories: CATEGORIES,
      today: '2026-12-16',
    });

    expect(res.mode).toBe('single_receipt');
    expect(res.movements[0]).toMatchObject({
      description: 'DISTRIBUIDORA PASTEUR',
      occurredOn: '2026-12-15',
      amountMinor: 53667,
      taxAmountMinor: 51,
      paymentMethod: 'debit_card',
      suggestedCategoryId: 'cat-med',
    });
  });
});
