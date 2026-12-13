import { describe, expect, it } from 'vitest';
import type { Budget } from '../models/budget';
import type { Expense, ExpenseAllocation } from '../models/expense';
import { evaluateBudget } from './budget-evaluator';

const NOW = '2026-12-12T12:00:00.000Z';

function makeBudget(overrides: Partial<Budget> = {}): Budget {
  return {
    id: 'b1',
    name: 'Topes Mes',
    targetType: 'group',
    targetId: 'g-business',
    periodType: 'monthly',
    limitAmountMinor: 100000,
    warnThresholdPct: 75,
    isActive: true,
    createdAt: NOW,
    updatedAt: NOW,
    ...overrides,
  };
}

describe('budget-evaluator', () => {
  const allocations: ExpenseAllocation[] = [
    {
      id: 'a1',
      expenseId: 'e1',
      groupId: 'g-business',
      categoryId: 'cat-1',
      amountMinor: 50000,
    },
    {
      id: 'a2',
      expenseId: 'e2',
      groupId: 'g-business',
      categoryId: 'cat-2',
      amountMinor: 30000,
    },
    {
      id: 'a3',
      expenseId: 'e3',
      groupId: 'g-business',
      categoryId: 'cat-1',
      amountMinor: 90000,
    },
  ];

  const expenses: Expense[] = [
    {
      id: 'e1',
      occurredOn: '2026-12-05',
      merchant: 'Insumos A',
      totalAmountMinor: 50000,
      baseAmountMinor: 50000,
      currency: 'COP',
      paymentMethod: 'cash',
      source: 'manual',
      tags: [],
      allocations: [allocations[0]],
      createdAt: NOW,
      updatedAt: NOW,
    },
    {
      id: 'e2',
      occurredOn: '2026-12-10',
      merchant: 'Insumos B',
      totalAmountMinor: 30000,
      baseAmountMinor: 30000,
      currency: 'COP',
      paymentMethod: 'transfer',
      source: 'manual',
      tags: [],
      allocations: [allocations[1]],
      createdAt: NOW,
      updatedAt: NOW,
    },
    {
      id: 'e3',
      occurredOn: '2026-11-20',
      merchant: 'Mes anterior',
      totalAmountMinor: 90000,
      baseAmountMinor: 90000,
      currency: 'COP',
      paymentMethod: 'cash',
      source: 'manual',
      tags: [],
      allocations: [allocations[2]],
      createdAt: NOW,
      updatedAt: NOW,
    },
  ];

  it('marca estado warning cuando alcanza el umbral y ok cuando está por debajo', () => {
    const warningEval = evaluateBudget(
      makeBudget(),
      expenses,
      allocations,
      '2026-12-12',
    );
    expect(warningEval.spentMinor).toBe(80000);
    expect(warningEval.remainingMinor).toBe(20000);
    expect(warningEval.pctUsed).toBe(80);
    expect(warningEval.status).toBe('warning');

    const okEval = evaluateBudget(
      makeBudget({ targetType: 'category', targetId: 'cat-1' }),
      expenses,
      allocations,
      '2026-12-12',
    );
    expect(okEval.spentMinor).toBe(50000);
    expect(okEval.pctUsed).toBe(50);
    expect(okEval.status).toBe('ok');
  });

  it('marca estado exceeded y respeta rangos personalizados', () => {
    const exceededEval = evaluateBudget(
      makeBudget({
        periodType: 'custom_range',
        startsOn: '2026-11-01',
        endsOn: '2026-12-31',
      }),
      expenses,
      allocations,
      '2026-12-12',
    );

    expect(exceededEval.spentMinor).toBe(170000);
    expect(exceededEval.remainingMinor).toBe(-70000);
    expect(exceededEval.pctUsed).toBe(170);
    expect(exceededEval.status).toBe('exceeded');
  });
});
