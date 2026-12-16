import { describe, expect, it } from 'vitest';
import type { Budget } from '../models/budget';
import type { Category } from '../models/category';
import type { Expense, ExpenseAllocation } from '../models/expense';
import { computeFrequentEntries, computeQuickInsight } from './quick-insights';

describe('quick-insights service', () => {
  const categories: Category[] = [
    {
      id: 'cat-rest',
      name: 'Restaurante',
      slug: 'restaurante',
      scope: 'personal',
      color: '#F59E0B',
      icon: 'utensils',
      sortOrder: 1,
      isSystem: true,
      isArchived: false,
      createdAt: '2026-01-01T00:00:00Z',
    },
    {
      id: 'cat-insumos',
      name: 'Insumos',
      slug: 'insumos',
      scope: 'business',
      color: '#10B981',
      icon: 'package',
      sortOrder: 2,
      isSystem: true,
      isArchived: false,
      createdAt: '2026-01-01T00:00:00Z',
    },
  ];

  const allocations: ExpenseAllocation[] = [
    {
      id: 'al-1',
      expenseId: 'exp-1',
      groupId: 'grp-personal',
      categoryId: 'cat-rest',
      amountMinor: 40000,
    },
    {
      id: 'al-2',
      expenseId: 'exp-2',
      groupId: 'grp-business',
      categoryId: 'cat-insumos',
      amountMinor: 120000,
    },
    {
      id: 'al-3',
      expenseId: 'exp-3',
      groupId: 'grp-personal',
      categoryId: 'cat-rest',
      amountMinor: 40000,
    },
    {
      id: 'al-4',
      expenseId: 'exp-4',
      groupId: 'grp-personal',
      categoryId: 'cat-rest',
      amountMinor: 90000,
    },
  ];

  const expenses: Expense[] = [
    {
      id: 'exp-1',
      totalAmountMinor: 40000,
      currency: 'COP',
      baseAmountMinor: 40000,
      occurredOn: '2026-12-10',
      merchant: 'Café Central',
      paymentMethod: 'cash',
      source: 'manual',
      tags: [],
      allocations: [allocations[0]],
      createdAt: '2026-12-10T10:00:00Z',
      updatedAt: '2026-12-10T10:00:00Z',
    },
    {
      id: 'exp-2',
      totalAmountMinor: 120000,
      currency: 'COP',
      baseAmountMinor: 120000,
      occurredOn: '2026-12-12',
      merchant: 'Harinas del Norte',
      paymentMethod: 'transfer',
      source: 'manual',
      tags: [],
      allocations: [allocations[1]],
      createdAt: '2026-12-12T10:00:00Z',
      updatedAt: '2026-12-12T10:00:00Z',
    },
    {
      id: 'exp-3',
      totalAmountMinor: 40000,
      currency: 'COP',
      baseAmountMinor: 40000,
      occurredOn: '2026-12-14',
      merchant: 'Café Central',
      paymentMethod: 'cash',
      source: 'manual',
      tags: [],
      allocations: [allocations[2]],
      createdAt: '2026-12-14T10:00:00Z',
      updatedAt: '2026-12-14T10:00:00Z',
    },
    {
      id: 'exp-4',
      totalAmountMinor: 90000,
      currency: 'COP',
      baseAmountMinor: 90000,
      occurredOn: '2026-11-18',
      merchant: 'Restaurante Sur',
      paymentMethod: 'debit_card',
      source: 'manual',
      tags: [],
      allocations: [allocations[3]],
      createdAt: '2026-11-18T10:00:00Z',
      updatedAt: '2026-11-18T10:00:00Z',
    },
  ];

  const budgets: Budget[] = [
    {
      id: 'b-1',
      name: 'Tope Restaurante',
      targetType: 'category',
      targetId: 'cat-rest',
      periodType: 'monthly',
      limitAmountMinor: 100000,
      warnThresholdPct: 80,
      isActive: true,
      createdAt: '2026-12-01T00:00:00Z',
      updatedAt: '2026-12-01T00:00:00Z',
    },
  ];

  it('responde las 6 consultas locales correctamente', () => {
    const baseOpts = {
      expenses,
      allocations,
      categories,
      budgets,
      today: '2026-12-15',
      currency: 'COP' as const,
    };

    const monthRes = computeQuickInsight('month_total', baseOpts);
    expect(monthRes.headline).toContain('200.000');

    const yearRes = computeQuickInsight('year_total', baseOpts);
    expect(yearRes.headline).toContain('290.000');

    const topCats = computeQuickInsight('top_categories', baseOpts);
    expect(topCats.headline).toContain('Insumos');

    const vsPrev = computeQuickInsight('vs_last_month', baseOpts);
    expect(vsPrev.headline).toContain('110.000');

    const largest = computeQuickInsight('largest_expenses', baseOpts);
    expect(largest.headline).toContain('Harinas del Norte');

    const budgetsRes = computeQuickInsight('budgets', baseOpts);
    expect(budgetsRes.lines[0].value).toBe('80%');
  });

  it('ordena comercios frecuentes y entrega ejemplos por defecto si no hay historial', () => {
    const frequent = computeFrequentEntries(expenses, 3);
    expect(frequent[0].merchant).toBe('Café Central');
    expect(frequent[0].count).toBe(2);

    const defaults = computeFrequentEntries([], 3);
    expect(defaults).toHaveLength(3);
    expect(defaults[0].phrase).toBe('café 3500');
  });
});
