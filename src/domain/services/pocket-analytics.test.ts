import { describe, expect, it } from 'vitest';
import type { Category } from '../models/category';
import type { Expense } from '../models/expense';
import type { Income } from '../models/income';
import type { IncomePocket } from '../models/income-pocket';
import { computePocketAnalytics } from './pocket-analytics';

const NOW = '2026-12-16T10:00:00.000Z';

const POCKETS: IncomePocket[] = [
  {
    id: 'pkt-personal',
    name: 'Bolsa Personal',
    kind: 'personal',
    color: '#38BDF8',
    icon: 'wallet',
    isDefault: true,
    isArchived: false,
    sortOrder: 1,
    createdAt: NOW,
    updatedAt: NOW,
  },
  {
    id: 'pkt-business',
    name: 'Bolsa Emprendimiento',
    kind: 'business',
    color: '#10B981',
    icon: 'briefcase',
    isDefault: false,
    isArchived: false,
    sortOrder: 2,
    createdAt: NOW,
    updatedAt: NOW,
  },
  {
    id: 'pkt-savings',
    name: 'Bolsa Ahorro',
    kind: 'savings',
    color: '#F59E0B',
    icon: 'piggy-bank',
    isDefault: false,
    isArchived: false,
    sortOrder: 3,
    createdAt: NOW,
    updatedAt: NOW,
  },
];

const CATEGORIES: Category[] = [
  {
    id: 'cat-food',
    name: 'Restaurante',
    slug: 'restaurante',
    scope: 'personal',
    color: '#F59E0B',
    icon: 'utensils',
    sortOrder: 1,
    isSystem: true,
    isArchived: false,
    createdAt: NOW,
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
    createdAt: NOW,
  },
  {
    id: 'cat-hogar',
    name: 'Mercado / Hogar',
    slug: 'mercado-hogar',
    scope: 'both',
    color: '#38BDF8',
    icon: 'shopping-cart',
    sortOrder: 3,
    isSystem: true,
    isArchived: false,
    createdAt: NOW,
  },
];

describe('pocket-analytics', () => {
  it('calcula saldo acumulado vs periodo, tasas de consumo/retención, salud y top categorías por bolsa', () => {
    const incomes: Income[] = [
      // Mes anterior en personal (suma al acumulado pero no al periodo)
      {
        id: 'inc-prev',
        amountMinor: 500000,
        currency: 'COP',
        baseAmountMinor: 500000,
        savedAmountMinor: 0,
        occurredOn: '2026-11-20',
        title: 'Saldo previo',
        incomePocketId: 'pkt-personal',
        paymentMethod: 'transfer',
        createdAt: NOW,
        updatedAt: NOW,
      },
      {
        id: 'inc-pers-dec',
        amountMinor: 1000000,
        currency: 'COP',
        baseAmountMinor: 1000000,
        savedAmountMinor: 0,
        occurredOn: '2026-12-05',
        title: 'Sueldo Diciembre',
        incomePocketId: 'pkt-personal',
        paymentMethod: 'transfer',
        createdAt: NOW,
        updatedAt: NOW,
      },
      {
        id: 'inc-biz-dec',
        amountMinor: 100000,
        currency: 'COP',
        baseAmountMinor: 100000,
        savedAmountMinor: 0,
        occurredOn: '2026-12-08',
        title: 'Venta cliente',
        incomePocketId: 'pkt-business',
        paymentMethod: 'transfer',
        createdAt: NOW,
        updatedAt: NOW,
      },
      {
        id: 'inc-unassigned',
        amountMinor: 40000,
        currency: 'COP',
        baseAmountMinor: 40000,
        savedAmountMinor: 0,
        occurredOn: '2026-12-10',
        title: 'Ingreso suelto',
        paymentMethod: 'cash',
        createdAt: NOW,
        updatedAt: NOW,
      },
    ];

    const expenses: Expense[] = [
      // Gasto dividido pagado desde Bolsa Personal (850k -> 85% -> warning)
      {
        id: 'exp-split',
        totalAmountMinor: 850000,
        baseAmountMinor: 850000,
        currency: 'COP',
        occurredOn: '2026-12-06',
        merchant: 'Compra Mixta',
        paymentMethod: 'debit_card',
        incomePocketId: 'pkt-personal',
        source: 'manual',
        tags: [],
        allocations: [
          {
            id: 'al-1',
            expenseId: 'exp-split',
            groupId: 'grp-personal',
            categoryId: 'cat-hogar',
            amountMinor: 600000,
          },
          {
            id: 'al-2',
            expenseId: 'exp-split',
            groupId: 'grp-personal',
            categoryId: 'cat-food',
            amountMinor: 250000,
          },
        ],
        createdAt: NOW,
        updatedAt: NOW,
      },
      // Gasto en Bolsa Emprendimiento supera ingreso (150k > 100k -> deficit)
      {
        id: 'exp-biz',
        totalAmountMinor: 150000,
        baseAmountMinor: 150000,
        currency: 'COP',
        occurredOn: '2026-12-09',
        merchant: 'Mayorista',
        paymentMethod: 'transfer',
        incomePocketId: 'pkt-business',
        source: 'manual',
        tags: [],
        allocations: [
          {
            id: 'al-3',
            expenseId: 'exp-biz',
            groupId: 'grp-business',
            categoryId: 'cat-insumos',
            amountMinor: 150000,
          },
        ],
        createdAt: NOW,
        updatedAt: NOW,
      },
      {
        id: 'exp-unassigned',
        totalAmountMinor: 20000,
        baseAmountMinor: 20000,
        currency: 'COP',
        occurredOn: '2026-12-11',
        merchant: 'Parqueadero',
        paymentMethod: 'cash',
        source: 'manual',
        tags: [],
        allocations: [
          {
            id: 'al-4',
            expenseId: 'exp-unassigned',
            groupId: 'grp-personal',
            categoryId: 'cat-food',
            amountMinor: 20000,
          },
        ],
        createdAt: NOW,
        updatedAt: NOW,
      },
    ];

    const fullReport = computePocketAnalytics({
      pockets: POCKETS,
      incomes,
      expenses,
      categories: CATEGORIES,
      start: '2026-12-01',
      end: '2026-12-31',
      pocketId: 'all',
    });

    expect(fullReport.granularity).toBe('day');
    expect(fullReport.byPeriod).toHaveLength(31);
    expect(fullReport.totalPeriodIncomesMinor).toBe(1100000);
    expect(fullReport.totalPeriodExpensesMinor).toBe(1000000);
    expect(fullReport.totalCumulativeBalanceMinor).toBe(600000);
    expect(fullReport.unassignedPeriodIncomesMinor).toBe(40000);
    expect(fullReport.unassignedPeriodExpensesMinor).toBe(20000);
    expect(fullReport.averageExpenseMinor).toBe(500000);

    const personalRow = fullReport.rows.find((r) => r.pocket.id === 'pkt-personal')!;
    expect(personalRow.periodIncomesMinor).toBe(1000000);
    expect(personalRow.cumulativeIncomesMinor).toBe(1500000);
    expect(personalRow.cumulativeBalanceMinor).toBe(650000);
    expect(personalRow.consumptionRatePct).toBe(85);
    expect(personalRow.retentionRatePct).toBe(15);
    expect(personalRow.healthStatus).toBe('warning');
    expect(personalRow.topCategories.map((c) => c.categoryId)).toEqual([
      'cat-hogar',
      'cat-food',
    ]);

    const bizRow = fullReport.rows.find((r) => r.pocket.id === 'pkt-business')!;
    expect(bizRow.healthStatus).toBe('deficit');
    expect(bizRow.consumptionRatePct).toBe(150);

    const savingsRow = fullReport.rows.find((r) => r.pocket.id === 'pkt-savings')!;
    expect(savingsRow.healthStatus).toBe('idle');

    // Filtro por una bolsa específica y rango largo (> 60 días -> granularidad mensual)
    const scopedReport = computePocketAnalytics({
      pockets: POCKETS,
      incomes,
      expenses,
      categories: CATEGORIES,
      start: '2026-10-01',
      end: '2026-12-31',
      pocketId: 'pkt-personal',
    });

    expect(scopedReport.granularity).toBe('month');
    expect(scopedReport.byPeriod).toHaveLength(3);
    expect(scopedReport.scopedRows).toHaveLength(1);
    expect(scopedReport.totalPeriodIncomesMinor).toBe(1500000);
    expect(scopedReport.totalPeriodExpensesMinor).toBe(850000);
  });
});
