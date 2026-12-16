import { describe, expect, it } from 'vitest';
import type { NaturalLanguageContext } from '../ports/natural-language';
import { parseNaturalLanguageEntry } from './nl-entry-parser';

const CONTEXT: NaturalLanguageContext = {
  today: '2026-12-15',
  groups: [
    { id: 'grp-personal', name: 'Gastos Personales', groupKind: 'personal' },
    { id: 'grp-business', name: 'Gastos Emprendimiento', groupKind: 'business' },
    { id: 'grp-navidad', name: 'Gastos Navidad', groupKind: 'event' },
  ],
  categories: [
    { id: 'cat-rest', name: 'Restaurante', slug: 'restaurante', scope: 'personal' },
    { id: 'cat-med', name: 'Medicamentos', slug: 'medicamentos', scope: 'personal' },
    { id: 'cat-rec', name: 'Recreación', slug: 'recreacion', scope: 'personal' },
    { id: 'cat-merc', name: 'Mercado / Hogar', slug: 'mercado-hogar', scope: 'both' },
    { id: 'cat-trans', name: 'Transporte', slug: 'transporte', scope: 'both' },
    { id: 'cat-serv', name: 'Servicios Públicos', slug: 'servicios', scope: 'both' },
    { id: 'cat-insumos', name: 'Insumos / Materia Prima', slug: 'insumos', scope: 'business' },
    { id: 'cat-emp', name: 'Empaques', slug: 'empaques', scope: 'business' },
    { id: 'cat-env', name: 'Envíos', slug: 'envios', scope: 'business' },
  ],
};

describe('nl-entry-parser', () => {
  it('1. parsea gasto simple "café 3500"', () => {
    const res = parseNaturalLanguageEntry('café 3500', CONTEXT);
    expect(res.kind).toBe('expense');
    expect(res.amountMinor).toBe(3500);
    expect(res.merchantOrTitle).toBe('Café');
    expect(res.suggestedCategoryId).toBe('cat-rest');
    expect(res.occurredOn).toBe('2026-12-15');
    expect(res.confidence).toBe('high');
  });

  it('2. parsea "almuerzo 42.000 nequi ayer" con método transferencia y fecha -1 día', () => {
    const res = parseNaturalLanguageEntry('almuerzo 42.000 nequi ayer', CONTEXT);
    expect(res.kind).toBe('expense');
    expect(res.amountMinor).toBe(42000);
    expect(res.paymentMethod).toBe('transfer');
    expect(res.occurredOn).toBe('2026-12-14');
    expect(res.suggestedCategoryId).toBe('cat-rest');
  });

  it('3. parsea "tv 600.000 en 12 cuotas" detectando cuotas y tarjeta crédito sin confundir 12 con monto', () => {
    const res = parseNaturalLanguageEntry('tv 600.000 en 12 cuotas', CONTEXT);
    expect(res.kind).toBe('expense');
    expect(res.amountMinor).toBe(600000);
    expect(res.installmentCount).toBe(12);
    expect(res.paymentMethod).toBe('credit_card');
    expect(res.merchantOrTitle).toBe('Tv');
  });

  it('4. parsea "harina 85.000 emprendimiento efectivo" asignando grupo negocio y categoría insumos', () => {
    const res = parseNaturalLanguageEntry(
      'harina 85.000 emprendimiento efectivo',
      CONTEXT,
    );
    expect(res.amountMinor).toBe(85000);
    expect(res.paymentMethod).toBe('cash');
    expect(res.suggestedGroupId).toBe('grp-business');
    expect(res.suggestedCategoryId).toBe('cat-insumos');
  });

  it('5. parsea "sueldo 2.500.000 bancolombia" como ingreso con transferencia', () => {
    const res = parseNaturalLanguageEntry('sueldo 2.500.000 bancolombia', CONTEXT);
    expect(res.kind).toBe('income');
    expect(res.amountMinor).toBe(2500000);
    expect(res.paymentMethod).toBe('transfer');
    expect(res.confidence).toBe('high');
  });

  it('6. parsea abreviaturas con k ("uber 18k")', () => {
    const res = parseNaturalLanguageEntry('uber 18k', CONTEXT);
    expect(res.amountMinor).toBe(18000);
    expect(res.suggestedCategoryId).toBe('cat-trans');
    expect(res.merchantOrTitle).toBe('Uber');
  });

  it('7. parsea abreviaturas con millones ("freelance 1.5M") como ingreso', () => {
    const res = parseNaturalLanguageEntry('freelance 1.5M', CONTEXT);
    expect(res.kind).toBe('income');
    expect(res.amountMinor).toBe(1500000);
  });

  it('8. parsea "45 mil daviplata" y resuelve "45 mil" correctamente', () => {
    const res = parseNaturalLanguageEntry('cajas torta 45 mil daviplata', CONTEXT);
    expect(res.amountMinor).toBe(45000);
    expect(res.paymentMethod).toBe('transfer');
    expect(res.suggestedCategoryId).toBe('cat-emp');
    expect(res.suggestedGroupId).toBe('grp-business');
  });

  it('9. parsea "antier farmacia 28.500 debito" restando 2 días', () => {
    const res = parseNaturalLanguageEntry('antier farmacia 28.500 debito', CONTEXT);
    expect(res.occurredOn).toBe('2026-12-13');
    expect(res.amountMinor).toBe(28500);
    expect(res.paymentMethod).toBe('debit_card');
    expect(res.suggestedCategoryId).toBe('cat-med');
  });

  it('10. parsea fecha explícita DD/MM/YYYY ("epm 120000 10/12/2026")', () => {
    const res = parseNaturalLanguageEntry('epm 120000 10/12/2026', CONTEXT);
    expect(res.occurredOn).toBe('2026-12-10');
    expect(res.amountMinor).toBe(120000);
    expect(res.suggestedCategoryId).toBe('cat-serv');
  });

  it('11. detecta grupo Navidad cuando se menciona en la frase', () => {
    const res = parseNaturalLanguageEntry('regalos navidad 95.000 visa', CONTEXT);
    expect(res.suggestedGroupId).toBe('grp-navidad');
    expect(res.amountMinor).toBe(95000);
    expect(res.paymentMethod).toBe('credit_card');
  });

  it('12. detecta ingreso "me pagaron venta torta 180k efectivo"', () => {
    const res = parseNaturalLanguageEntry(
      'me pagaron venta torta 180k efectivo',
      CONTEXT,
    );
    expect(res.kind).toBe('income');
    expect(res.amountMinor).toBe(180000);
    expect(res.paymentMethod).toBe('cash');
  });

  it('13. detecta supermercado D1 / Éxito como Mercado / Hogar', () => {
    const res = parseNaturalLanguageEntry('mercado d1 76.400 hoy', CONTEXT);
    expect(res.amountMinor).toBe(76400);
    expect(res.suggestedCategoryId).toBe('cat-merc');
    expect(res.occurredOn).toBe('2026-12-15');
  });

  it('14. detecta domicilio Rappi como categoría Envíos y grupo Negocio', () => {
    const res = parseNaturalLanguageEntry('domicilio rappi 12000', CONTEXT);
    expect(res.amountMinor).toBe(12000);
    expect(res.suggestedCategoryId).toBe('cat-env');
    expect(res.suggestedGroupId).toBe('grp-business');
  });

  it('15. maneja texto sin monto devolviendo confidence low', () => {
    const res = parseNaturalLanguageEntry('almuerzo con cliente', CONTEXT);
    expect(res.amountMinor).toBeUndefined();
    expect(res.confidence).toBe('low');
    expect(res.merchantOrTitle).toBe('Almuerzo cliente');
  });
});
