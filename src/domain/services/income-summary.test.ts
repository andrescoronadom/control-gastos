import { describe, expect, it } from 'vitest';
import type { Income } from '../models/income';
import {
  buildSixMonthIncomeSeries,
  computeSavedAmountFromPct,
  computeSavedPctFromAmount,
  filterIncomesByGroup,
  summarizeIncomesForMonth,
} from './income-summary';

function makeIncome(overrides: Partial<Income> = {}): Income {
  return {
    id: 'inc-1',
    amountMinor: 2_000_000,
    currency: 'COP',
    baseAmountMinor: 2_000_000,
    savedAmountMinor: 200_000,
    savedPct: 10,
    occurredOn: '2026-12-15',
    title: 'Sueldo',
    sourceTag: 'sueldo',
    groupId: 'grp-personal',
    paymentMethod: 'transfer',
    createdAt: '2026-12-15T10:00:00.000Z',
    updatedAt: '2026-12-15T10:00:00.000Z',
    ...overrides,
  };
}

describe('income-summary service', () => {
  it('calcula ahorro bidireccional entre porcentaje y monto en enteros', () => {
    expect(computeSavedAmountFromPct(2_000_000, 10)).toBe(200_000);
    expect(computeSavedAmountFromPct(2_000_000, 150)).toBe(2_000_000);
    expect(computeSavedAmountFromPct(2_000_000, -5)).toBe(0);

    expect(computeSavedPctFromAmount(2_000_000, 300_000)).toBe(15);
    expect(computeSavedPctFromAmount(0, 100)).toBe(0);
  });

  it('filtra por grupo, resume mes y construye serie de 6 meses con ahorro acumulado', () => {
    const list: Income[] = [
      makeIncome({
        id: 'inc-oct',
        occurredOn: '2026-10-05',
        baseAmountMinor: 1_000_000,
        savedAmountMinor: 100_000,
        groupId: 'grp-personal',
      }),
      makeIncome({
        id: 'inc-dec-1',
        occurredOn: '2026-12-01',
        baseAmountMinor: 2_000_000,
        savedAmountMinor: 250_000,
        groupId: 'grp-personal',
      }),
      makeIncome({
        id: 'inc-dec-biz',
        occurredOn: '2026-12-10',
        baseAmountMinor: 500_000,
        savedAmountMinor: 50_000,
        groupId: 'grp-business',
      }),
    ];

    expect(filterIncomesByGroup(list, 'grp-personal')).toHaveLength(2);

    const decSummary = summarizeIncomesForMonth(list, '2026-12', 'grp-personal');
    expect(decSummary.totalMinor).toBe(2_000_000);
    expect(decSummary.savedMinor).toBe(250_000);
    expect(decSummary.savedPct).toBe(12.5);
    expect(decSummary.count).toBe(1);

    const series = buildSixMonthIncomeSeries(list, '2026-12', 'grp-personal', 6);
    expect(series).toHaveLength(6);
    expect(series.map((p) => p.ym)).toEqual([
      '2026-07',
      '2026-08',
      '2026-09',
      '2026-10',
      '2026-11',
      '2026-12',
    ]);
    expect(series[3].incomeMinor).toBe(1_000_000);
    expect(series[3].cumulativeSavedMinor).toBe(100_000);
    expect(series[5].incomeMinor).toBe(2_000_000);
    expect(series[5].cumulativeSavedMinor).toBe(350_000);
  });
});
