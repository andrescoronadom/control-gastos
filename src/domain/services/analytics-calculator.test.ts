import { describe, expect, it } from 'vitest';
import type { Category } from '../models/category';
import type { Expense, ExpenseAllocation } from '../models/expense';
import type { ExpenseGroup } from '../models/group';
import {
  computeExpenseAnalytics,
  previousPeriodRange,
} from './analytics-calculator';

const NOW = '2026-12-12T12:00:00.000Z';

const GROUPS: ExpenseGroup[] = [
  {
    id: 'g-personal',
    name: 'Personal',
    slug: 'personal',
    groupKind: 'personal',
    color: '#38BDF8',
    icon: 'wallet',
    isDefault: true,
    isArchived: false,
    createdAt: NOW,
    updatedAt: NOW,
  },
  {
    id: 'g-business',
    name: 'Emprendimiento',
    slug: 'emprendimiento',
    groupKind: 'business',
    color: '#0E6F55',
    icon: 'briefcase',
    isDefault: false,
    isArchived: false,
    createdAt: NOW,
    updatedAt: NOW,
  },
];

const CATEGORIES: Category[] = [
  {
    id: 'cat-insumos',
    name: 'Insumos',
    slug: 'insumos',
    scope: 'business',
    color: '#0E6F55',
    icon: 'package',
    sortOrder: 1,
    isSystem: true,
    isArchived: false,
    createdAt: NOW,
  },
  {
    id: 'cat-rest',
    name: 'Restaurantes',
    slug: 'restaurantes',
    scope: 'personal',
    color: '#F59E0B',
    icon: 'utensils',
    sortOrder: 2,
    isSystem: true,
    isArchived: false,
    createdAt: NOW,
  },
];

describe('analytics-calculator', () => {
  it('calcula correctamente el rango previo equivalente para meses completos y rangos libres', () => {
    expect(previousPeriodRange('2026-12-01', '2026-12-31')).toEqual({
      start: '2026-11-01',
      end: '2026-11-30',
    });

    expect(previousPeriodRange('2026-01-01', '2026-01-31')).toEqual({
      start: '2025-12-01',
      end: '2025-12-31',
    });

    expect(previousPeriodRange('2026-12-06', '2026-12-12')).toEqual({
      start: '2026-11-29',
      end: '2026-12-05',
    });
  });

  it('evita doble conteo en gastos divididos y calcula variación porcentual contra el periodo previo', () => {
    const allocations: ExpenseAllocation[] = [
      {
        id: 'a1',
        expenseId: 'e-prev',
        groupId: 'g-business',
        categoryId: 'cat-insumos',
        amountMinor: 100000,
      },
      {
        id: 'a2',
        expenseId: 'e-split',
        groupId: 'g-business',
        categoryId: 'cat-insumos',
        amountMinor: 60000,
      },
      {
        id: 'a3',
        expenseId: 'e-split',
        groupId: 'g-personal',
        categoryId: 'cat-rest',
        amountMinor: 40000,
      },
      {
        id: 'a4',
        expenseId: 'e-pers',
        groupId: 'g-personal',
        categoryId: 'cat-rest',
        amountMinor: 20000,
      },
    ];

    const expenses: Expense[] = [
      {
        id: 'e-prev',
        occurredOn: '2026-11-15',
        merchant: 'Mayorista Dulce',
        totalAmountMinor: 100000,
        baseAmountMinor: 100000,
        currency: 'COP',
        paymentMethod: 'transfer',
        source: 'manual',
        tags: [],
        allocations: [allocations[0]],
        createdAt: NOW,
        updatedAt: NOW,
      },
      {
        id: 'e-split',
        occurredOn: '2026-12-10',
        merchant: 'D1',
        totalAmountMinor: 100000,
        baseAmountMinor: 100000,
        currency: 'COP',
        paymentMethod: 'debit_card',
        source: 'manual',
        tags: [],
        allocations: [allocations[1], allocations[2]],
        createdAt: NOW,
        updatedAt: NOW,
      },
      {
        id: 'e-pers',
        occurredOn: '2026-12-11',
        merchant: 'Café Central',
        totalAmountMinor: 20000,
        baseAmountMinor: 20000,
        currency: 'COP',
        paymentMethod: 'cash',
        source: 'manual',
        tags: [],
        allocations: [allocations[3]],
        createdAt: NOW,
        updatedAt: NOW,
      },
    ];

    const allAnalytics = computeExpenseAnalytics({
      expenses,
      allocations,
      groups: GROUPS,
      categories: CATEGORIES,
      start: '2026-12-01',
      end: '2026-12-31',
      groupId: 'all',
    });

    expect(allAnalytics.totalMinor).toBe(120000);
    expect(allAnalytics.previousTotalMinor).toBe(100000);
    expect(allAnalytics.changePct).toBe(20);
    expect(allAnalytics.expenseCount).toBe(2);
    expect(allAnalytics.byCategory[0]?.categoryId).toBe('cat-insumos');
    expect(allAnalytics.byCategory[0]?.amountMinor).toBe(60000);

    const businessOnly = computeExpenseAnalytics({
      expenses,
      allocations,
      groups: GROUPS,
      categories: CATEGORIES,
      start: '2026-12-01',
      end: '2026-12-31',
      groupId: 'g-business',
    });

    expect(businessOnly.totalMinor).toBe(60000);
    expect(businessOnly.previousTotalMinor).toBe(100000);
    expect(businessOnly.changePct).toBe(-40);
    expect(businessOnly.expenseCount).toBe(1);
    expect(businessOnly.topMerchants).toEqual([
      { merchant: 'D1', amountMinor: 60000, count: 1 },
    ]);
  });
});
