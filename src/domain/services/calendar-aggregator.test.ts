import { describe, expect, it } from 'vitest';
import type { Expense } from '../models/expense';
import type { Income } from '../models/income';
import {
  buildCalendarMonthGrid,
  buildUnifiedTimeline,
  matchesIncomeSearch,
} from './calendar-aggregator';

function makeExpense(overrides: Partial<Expense> = {}): Expense {
  return {
    id: 'exp-1',
    totalAmountMinor: 50000,
    baseAmountMinor: 50000,
    currency: 'COP',
    occurredOn: '2026-12-15',
    merchant: 'Supermercado',
    paymentMethod: 'debit_card',
    source: 'manual',
    tags: [],
    allocations: [
      {
        id: 'alloc-1',
        expenseId: 'exp-1',
        groupId: 'grp-personal',
        categoryId: 'cat-mercado',
        amountMinor: 50000,
      },
    ],
    createdAt: '2026-12-15T10:00:00.000Z',
    updatedAt: '2026-12-15T10:00:00.000Z',
    ...overrides,
  };
}

function makeIncome(overrides: Partial<Income> = {}): Income {
  return {
    id: 'inc-1',
    amountMinor: 2000000,
    baseAmountMinor: 2000000,
    currency: 'COP',
    savedAmountMinor: 200000,
    savedPct: 10,
    occurredOn: '2026-12-15',
    title: 'Sueldo Diciembre',
    sourceTag: 'sueldo',
    groupId: 'grp-personal',
    paymentMethod: 'transfer',
    createdAt: '2026-12-15T09:00:00.000Z',
    updatedAt: '2026-12-15T09:00:00.000Z',
    ...overrides,
  };
}

describe('calendar-aggregator service', () => {
  it('unifica ingresos y gastos por día filtrando correctamente por grupo', () => {
    const expenses = [
      makeExpense({ id: 'exp-1', occurredOn: '2026-12-15' }),
      makeExpense({
        id: 'exp-biz',
        occurredOn: '2026-12-14',
        totalAmountMinor: 80000,
        baseAmountMinor: 80000,
        allocations: [
          {
            id: 'alloc-biz',
            expenseId: 'exp-biz',
            groupId: 'grp-business',
            categoryId: 'cat-insumos',
            amountMinor: 80000,
          },
        ],
      }),
    ];
    const incomes = [
      makeIncome({ id: 'inc-1', occurredOn: '2026-12-15' }),
      makeIncome({
        id: 'inc-biz',
        occurredOn: '2026-12-14',
        groupId: 'grp-business',
        amountMinor: 300000,
        baseAmountMinor: 300000,
      }),
    ];

    const allDays = buildUnifiedTimeline({ expenses, incomes, groupId: 'all' });
    expect(allDays).toHaveLength(2);
    expect(allDays[0].day).toBe('2026-12-15');
    expect(allDays[0].items.map((i) => i.kind)).toEqual(['expense', 'income']);
    expect(allDays[0].incomeMinor).toBe(2000000);
    expect(allDays[0].expenseMinor).toBe(50000);
    expect(allDays[0].netMinor).toBe(1950000);

    const personalDays = buildUnifiedTimeline({
      expenses,
      incomes,
      groupId: 'grp-personal',
    });
    expect(personalDays).toHaveLength(1);
    expect(personalDays[0].day).toBe('2026-12-15');
    expect(matchesIncomeSearch(incomes[0], 'sueldo')).toBe(true);
    expect(matchesIncomeSearch(incomes[0], 'farmacia')).toBe(false);
  });

  it('construye la grilla mensual lunes-domingo con conteos de ingresos y gastos', () => {
    // Diciembre 2026 empieza un martes (01 dic 2026) -> lunes 30 nov como primera celda
    const cells = buildCalendarMonthGrid({
      ym: '2026-12',
      expenses: [makeExpense({ occurredOn: '2026-12-15' })],
      incomes: [makeIncome({ occurredOn: '2026-12-15' })],
      groupId: 'all',
      today: '2026-12-15',
    });

    expect(cells.length % 7).toBe(0);
    expect(cells[0].ymd).toBe('2026-11-30');
    expect(cells[0].inCurrentMonth).toBe(false);

    const dec15 = cells.find((c) => c.ymd === '2026-12-15');
    expect(dec15).toBeDefined();
    expect(dec15?.inCurrentMonth).toBe(true);
    expect(dec15?.isToday).toBe(true);
    expect(dec15?.incomeCount).toBe(1);
    expect(dec15?.expenseCount).toBe(1);
    expect(dec15?.incomeMinor).toBe(2000000);
    expect(dec15?.expenseMinor).toBe(50000);
  });
});
