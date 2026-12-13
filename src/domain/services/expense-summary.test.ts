import { describe, expect, it } from 'vitest';
import type { Expense } from '../models/expense';
import type { ExpenseGroup } from '../models/group';
import {
  amountForGroup,
  filterExpensesByGroup,
  groupExpensesByDay,
  matchesSearch,
  summarizeByGroupKind,
} from './expense-summary';

const GROUPS = new Map<string, ExpenseGroup>([
  [
    'grp-personal',
    {
      id: 'grp-personal',
      name: 'Gastos Personales',
      slug: 'gastos-personales',
      groupKind: 'personal',
      color: '#38BDF8',
      icon: 'wallet',
      isArchived: false,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    },
  ],
  [
    'grp-business',
    {
      id: 'grp-business',
      name: 'Gastos Emprendimiento',
      slug: 'gastos-emprendimiento',
      groupKind: 'business',
      color: '#10B981',
      icon: 'briefcase',
      isArchived: false,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    },
  ],
]);

const SAMPLE_EXPENSES: Expense[] = [
  {
    id: 'exp-1',
    totalAmountMinor: 100000,
    currency: 'COP',
    baseAmountMinor: 100000,
    occurredOn: '2026-12-12',
    merchant: 'Supermercado La Economía',
    note: 'Chocolate y leche',
    paymentMethod: 'debit_card',
    source: 'manual',
    tags: [],
    allocations: [
      {
        id: 'a1',
        expenseId: 'exp-1',
        groupId: 'grp-business',
        categoryId: 'cat-insumos',
        amountMinor: 70000,
      },
      {
        id: 'a2',
        expenseId: 'exp-1',
        groupId: 'grp-personal',
        categoryId: 'cat-mercado-hogar',
        amountMinor: 30000,
      },
    ],
    createdAt: '2026-12-12T10:00:00.000Z',
    updatedAt: '2026-12-12T10:00:00.000Z',
  },
  {
    id: 'exp-2',
    totalAmountMinor: 45000,
    currency: 'COP',
    baseAmountMinor: 45000,
    occurredOn: '2026-12-11',
    merchant: 'Almuerzo Café Central',
    paymentMethod: 'cash',
    source: 'manual',
    tags: [],
    allocations: [
      {
        id: 'a3',
        expenseId: 'exp-2',
        groupId: 'grp-personal',
        categoryId: 'cat-restaurante',
        amountMinor: 45000,
      },
    ],
    createdAt: '2026-12-11T13:00:00.000Z',
    updatedAt: '2026-12-11T13:00:00.000Z',
  },
];

describe('expense-summary service', () => {
  it('resume totales por groupKind y respeta montos por grupo', () => {
    const summary = summarizeByGroupKind(SAMPLE_EXPENSES, GROUPS);
    expect(summary).toEqual({
      totalMinor: 145000,
      personalMinor: 75000,
      businessMinor: 70000,
      eventMinor: 0,
      count: 2,
    });

    expect(filterExpensesByGroup(SAMPLE_EXPENSES, 'grp-business')).toHaveLength(
      1,
    );
    expect(amountForGroup(SAMPLE_EXPENSES[0], 'grp-business')).toBe(70000);
  });

  it('agrupa por día con subtotales y busca sin tildes o por monto', () => {
    const grouped = groupExpensesByDay(SAMPLE_EXPENSES);
    expect(grouped).toHaveLength(2);
    expect(grouped[0].day).toBe('2026-12-12');
    expect(grouped[0].subtotalMinor).toBe(100000);

    expect(matchesSearch(SAMPLE_EXPENSES[0], 'economia')).toBe(true);
    expect(matchesSearch(SAMPLE_EXPENSES[0], 'chocolate')).toBe(true);
    expect(matchesSearch(SAMPLE_EXPENSES[1], '45.000')).toBe(true);
    expect(matchesSearch(SAMPLE_EXPENSES[1], 'farmacia')).toBe(false);
  });
});
