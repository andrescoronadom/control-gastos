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

  it('parsea correctamente una tirilla POS colombiana real (Distribuidora Pasteur) con coma de miles, fechas DIAN y tabla de impuestos', () => {
    const pasteurReceipt = [
      'DISTRIBUIDORA PASTEUR',
      '890941663-1',
      'FARMACIA PASTEUR AUTOPISTA SUR',
      'CARRERA 42 #46 - 326 LOCAL 1',
      'TELEFONO: 6044441400 - 6046043873',
      'RESPONSABLE DE IVA',
      'GRANDES CONTRIBUYENTES RES 2509/93',
      'AUT FACT 18764113912151',
      'FECHA INICIO 12-08-2026',
      'HASTA 11-02-2028',
      'DE: E434 1 A: E434 1000000',
      'AUTORETENEDORES RES 1366 11/01/1989',
      'RETENEDORES DE IVA',
      'FACT. ELECTRONICA DE VENTA: E43490432',
      'FECHA: 15-12-2026 13:33',
      'VENDEDOR: ANDREA ZAPATA CORREA',
      'SECUENCIA: 261472',
      'CODIGO-NOMBRE',
      'V.UNI ENT FRA DTO PARCIAL',
      '081864-SILIMARINA MINERALIN CAPSULAS FRASCO X 100 UNDS',
      '39,585   1  0     0     39,585',
      '281849-VITAMINA E CAPSULAS 400 UI',
      'CAJA X 150 UNDS',
      '68,817   0  30    0     13,763',
      '1256012-BOLSA MAHIZ GRANDE X 250 UNDS',
      '79,507   0  1     0        318',
      '----------[TOTAL DE FACTURA]----------',
      'TOTAL:                         53,667',
      '----------[FORMAS DE PAGO]------------',
      'MEDIO DE PAGO: TARJETA DEBITO',
      '53,667',
      'FORMA DE PAGO: CONTADO',
      'CAMBIO:                              0',
      '--------[RESUMEN DE IMPUESTOS]--------',
      'DESCRIPCION       BASE        IMPUESTO',
      'IVA DE: 19         267              51',
      'EXCLUIDAS:      53,348               0',
      'IMPOCONSUMO          0               0',
      'DATOS DEL CLIENTE:',
      'CORONADO ANDRES JOSE',
      'CC 71268880',
      'www.farmaciaspasteur.com.co',
    ].join('\n');

    const result = parseReceiptText(pasteurReceipt, CATEGORIES, 'COP');

    expect(result.merchant?.value).toBe('DISTRIBUIDORA PASTEUR');
    expect(result.occurredOn?.value).toBe('2026-12-15');
    expect(result.occurredOn?.confidence).toBe('high');
    expect(result.totalAmountMinor?.value).toBe(53667);
    expect(result.totalAmountMinor?.confidence).toBe('high');
    expect(result.taxAmountMinor?.value).toBe(51);
    expect(result.suggestedCategorySlug?.value).toBe('medicamentos');
    expect(result.paymentMethod?.value).toBe('debit_card');
    expect(result.paymentMethod?.confidence).toBe('high');
    expect(result.items.length).toBeGreaterThanOrEqual(3);
  });

  it('tolera ruido de teclado en encabezado, espacios en coma de miles y encabezados partidos en 2 líneas', () => {
    const noisyReceipt = [
      'Esc F2 F3 F4',
      '$ 4',
      'E R',
      'DROGUERIA PASTEUR',
      'NIT 890941663-1',
      'FECHA INICIO 12-08-2026',
      '15-12-2026 13:33',
      'TOTAL DE FACTURA',
      '53, 667',
      'MEDIO DE PAGO: TARJETA DEBITO',
      'FORMA DE PAGO: CONTADO',
      'IVA DE: 19  267  51',
    ].join('\n');

    const result = parseReceiptText(noisyReceipt, CATEGORIES, 'COP');
    expect(result.merchant?.value).toBe('DROGUERIA PASTEUR');
    expect(result.occurredOn?.value).toBe('2026-12-15');
    expect(result.totalAmountMinor?.value).toBe(53667);
    expect(result.taxAmountMinor?.value).toBe(51);
    expect(result.paymentMethod?.value).toBe('debit_card');
    expect(result.suggestedCategorySlug?.value).toBe('medicamentos');
  });
});
