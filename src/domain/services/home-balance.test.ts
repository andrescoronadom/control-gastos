import { describe, expect, it } from 'vitest';
import type { Category } from '../models/category';
import type { Expense } from '../models/expense';
import type { Income } from '../models/income';
import type { Order, OrderPayment } from '../models/order';
import type { BudgetEvaluation } from './budget-evaluator';
import {
  computeHomeBalance,
  computePinnedCategorySummaries,
  formatBalanceMoney,
  MASKED_MONEY,
} from './home-balance';

function makeExpense(partial: Partial<Expense> & Pick<Expense, 'id' | 'occurredOn' | 'allocations'>): Expense {
  const total = partial.allocations.reduce((s, a) => s + a.amountMinor, 0);
  return {
    totalAmountMinor: total,
    currency: 'COP',
    baseAmountMinor: total,
    merchant: 'Comercio test',
    paymentMethod: 'cash',
    source: 'manual',
    tags: [],
    createdAt: '2026-12-01T10:00:00Z',
    updatedAt: '2026-12-01T10:00:00Z',
    ...partial,
  };
}

function makeIncome(partial: Partial<Income> & Pick<Income, 'id' | 'occurredOn' | 'groupId' | 'baseAmountMinor'>): Income {
  return {
    amountMinor: partial.baseAmountMinor,
    currency: 'COP',
    savedAmountMinor: 0,
    title: 'Ingreso test',
    paymentMethod: 'transfer',
    createdAt: '2026-12-01T10:00:00Z',
    updatedAt: '2026-12-01T10:00:00Z',
    ...partial,
  };
}

function makeCategory(id: string, name: string, isArchived = false): Category {
  return {
    id,
    name,
    slug: id,
    scope: 'both',
    color: '#0E6F55',
    icon: 'utensils',
    sortOrder: 1,
    isSystem: false,
    isArchived,
    createdAt: '2026-12-01T00:00:00Z',
  };
}

describe('home-balance service', () => {
  const orders: Order[] = [
    {
      id: 'ord-1',
      origin: 'manual',
      orderNumber: 'QG-1',
      customerName: 'Ana',
      groupId: 'grp-business',
      items: [],
      subtotalMinor: 200000,
      deliveryFeeMinor: 0,
      discountMinor: 0,
      totalAmountMinor: 200000,
      currency: 'COP',
      orderedOn: '2026-12-05',
      status: 'delivered',
      createdAt: '2026-12-05T10:00:00Z',
      updatedAt: '2026-12-05T10:00:00Z',
    },
    {
      id: 'ord-cancelled',
      origin: 'manual',
      orderNumber: 'QG-2',
      customerName: 'Luis',
      groupId: 'grp-business',
      items: [],
      subtotalMinor: 100000,
      deliveryFeeMinor: 0,
      discountMinor: 0,
      totalAmountMinor: 100000,
      currency: 'COP',
      orderedOn: '2026-12-06',
      status: 'cancelled',
      createdAt: '2026-12-06T10:00:00Z',
      updatedAt: '2026-12-06T10:00:00Z',
    },
  ];

  const payments: OrderPayment[] = [
    {
      id: 'pay-1',
      orderId: 'ord-1',
      amountMinor: 150000,
      currency: 'COP',
      paidOn: '2026-12-10',
      paymentMethod: 'transfer',
      status: 'confirmed',
      createdAt: '2026-12-10T10:00:00Z',
    },
    {
      id: 'pay-refunded',
      orderId: 'ord-1',
      amountMinor: 50000,
      currency: 'COP',
      paidOn: '2026-12-11',
      paymentMethod: 'cash',
      status: 'refunded',
      createdAt: '2026-12-11T10:00:00Z',
    },
    {
      id: 'pay-cancelled-order',
      orderId: 'ord-cancelled',
      amountMinor: 80000,
      currency: 'COP',
      paidOn: '2026-12-12',
      paymentMethod: 'cash',
      status: 'confirmed',
      createdAt: '2026-12-12T10:00:00Z',
    },
    {
      id: 'pay-other-month',
      orderId: 'ord-1',
      amountMinor: 50000,
      currency: 'COP',
      paidOn: '2026-11-28',
      paymentMethod: 'cash',
      status: 'confirmed',
      createdAt: '2026-11-28T10:00:00Z',
    },
  ];

  const incomes: Income[] = [
    makeIncome({
      id: 'inc-1',
      occurredOn: '2026-12-02',
      groupId: 'grp-personal',
      baseAmountMinor: 1000000,
    }),
    makeIncome({
      id: 'inc-2',
      occurredOn: '2026-12-08',
      groupId: 'grp-business',
      baseAmountMinor: 200000,
    }),
    makeIncome({
      id: 'inc-nov',
      occurredOn: '2026-11-25',
      groupId: 'grp-personal',
      baseAmountMinor: 500000,
    }),
  ];

  const expenses: Expense[] = [
    makeExpense({
      id: 'exp-1',
      occurredOn: '2026-12-04',
      allocations: [
        {
          id: 'al-1',
          expenseId: 'exp-1',
          groupId: 'grp-personal',
          categoryId: 'cat-food',
          amountMinor: 120000,
        },
        {
          id: 'al-2',
          expenseId: 'exp-1',
          groupId: 'grp-business',
          categoryId: 'cat-insumos',
          amountMinor: 80000,
        },
      ],
    }),
    makeExpense({
      id: 'exp-2',
      occurredOn: '2026-12-14',
      allocations: [
        {
          id: 'al-3',
          expenseId: 'exp-2',
          groupId: 'grp-business',
          categoryId: 'cat-insumos',
          amountMinor: 400000,
        },
      ],
    }),
  ];

  it('calcula balance en "all" incluyendo ingresos directos, cobros confirmados de pedidos y gastos', () => {
    const res = computeHomeBalance({
      expenses,
      incomes,
      orders,
      orderPayments: payments,
      start: '2026-12-01',
      end: '2026-12-31',
      groupId: 'all',
    });

    expect(res.directIncomeMinor).toBe(1200000);
    expect(res.orderPaymentsIncomeMinor).toBe(150000);
    expect(res.totalIncomeMinor).toBe(1350000);
    expect(res.totalExpenseMinor).toBe(600000);
    expect(res.balanceMinor).toBe(750000);
    expect(res.movementCount).toBe(4);
  });

  it('filtra balance estricto para grupo business (con cobros de pedidos) y personal (sin cobros)', () => {
    const biz = computeHomeBalance({
      expenses,
      incomes,
      orders,
      orderPayments: payments,
      start: '2026-12-01',
      end: '2026-12-31',
      groupId: 'grp-business',
    });

    expect(biz.directIncomeMinor).toBe(200000);
    expect(biz.orderPaymentsIncomeMinor).toBe(150000);
    expect(biz.totalIncomeMinor).toBe(350000);
    expect(biz.totalExpenseMinor).toBe(480000);
    expect(biz.balanceMinor).toBe(-130000);

    const personal = computeHomeBalance({
      expenses,
      incomes,
      orders,
      orderPayments: payments,
      start: '2026-12-01',
      end: '2026-12-31',
      groupId: 'grp-personal',
    });

    expect(personal.directIncomeMinor).toBe(1000000);
    expect(personal.orderPaymentsIncomeMinor).toBe(0);
    expect(personal.totalExpenseMinor).toBe(120000);
    expect(personal.balanceMinor).toBe(880000);
  });

  it('no duplica en balance los ingresos vinculados por orderPaymentId cuando coexisten con OrderPayment', () => {
    const res = computeHomeBalance({
      expenses,
      incomes: [
        ...incomes,
        {
          id: 'inc-op-pay-1',
          amountMinor: 150000,
          currency: 'COP',
          baseAmountMinor: 150000,
          savedAmountMinor: 0,
          occurredOn: '2026-12-10',
          title: 'Pago pedido QG-1 · Ana',
          sourceTag: 'pedido',
          paymentMethod: 'transfer',
          includeInPnl: true,
          orderId: 'ord-1',
          orderPaymentId: 'pay-1',
          createdAt: '2026-12-10T10:00:00Z',
          updatedAt: '2026-12-10T10:00:00Z',
        },
      ],
      orders,
      orderPayments: payments,
      start: '2026-12-01',
      end: '2026-12-31',
      groupId: 'all',
    });

    expect(res.directIncomeMinor).toBe(1200000);
    expect(res.orderPaymentsIncomeMinor).toBe(150000);
    expect(res.totalIncomeMinor).toBe(1350000);
    expect(res.balanceMinor).toBe(750000);
  });

  it('resume hasta 3 categorías fijadas respetando splits, archivadas y presupuesto asociado', () => {
    const categoriesById = new Map<string, Category>([
      ['cat-food', makeCategory('cat-food', 'Restaurante')],
      ['cat-insumos', makeCategory('cat-insumos', 'Insumos')],
      ['cat-trans', makeCategory('cat-trans', 'Transporte')],
      ['cat-extra', makeCategory('cat-extra', 'Extra')],
      ['cat-arch', makeCategory('cat-arch', 'Archivada', true)],
    ]);

    const budgetEval: BudgetEvaluation = {
      budget: {
        id: 'b-1',
        name: 'Tope Insumos',
        targetType: 'category',
        targetId: 'cat-insumos',
        periodType: 'monthly',
        limitAmountMinor: 1000000,
        warnThresholdPct: 80,
        isActive: true,
        createdAt: '2026-12-01T00:00:00Z',
        updatedAt: '2026-12-01T00:00:00Z',
      },
      periodStart: '2026-12-01',
      periodEnd: '2026-12-31',
      spentMinor: 480000,
      remainingMinor: 520000,
      pctUsed: 48,
      status: 'ok',
    };

    const summaries = computePinnedCategorySummaries({
      pinnedCategoryIds: [
        'cat-arch',
        'cat-insumos',
        'cat-insumos',
        'cat-food',
        'cat-trans',
        'cat-extra',
      ],
      categoriesById,
      expenses,
      groupId: 'grp-business',
      budgetEvaluations: [budgetEval],
    });

    expect(summaries.map((s) => s.category.id)).toEqual([
      'cat-insumos',
      'cat-food',
      'cat-trans',
    ]);
    expect(summaries[0].spentMinor).toBe(480000);
    expect(summaries[0].expenseCount).toBe(2);
    expect(summaries[0].budgetEvaluation?.pctUsed).toBe(48);
    expect(summaries[1].spentMinor).toBe(0);
    expect(summaries[1].expenseCount).toBe(0);
  });

  it('formatea balances negativos, positivos y enmascarados en modo privacidad', () => {
    expect(formatBalanceMoney(250000, 'COP', false)).toContain('250.000');
    expect(formatBalanceMoney(-130000, 'COP', false)).toMatch(/^-/);
    expect(formatBalanceMoney(250000, 'COP', true)).toBe(MASKED_MONEY);
  });
});
