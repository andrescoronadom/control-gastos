import { describe, expect, it } from 'vitest';
import type { Expense } from '../models/expense';
import type { Income } from '../models/income';
import type { IncomePocket } from '../models/income-pocket';
import { computeIncomePocketSummaries } from './income-pocket-balance';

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
];

describe('income-pocket-balance', () => {
  it('calcula ingresos, gastos y saldo disponible por bolsa incluyendo saldos negativos y sin asignar', () => {
    const incomes: Income[] = [
      {
        id: 'inc-1',
        amountMinor: 1000000,
        currency: 'COP',
        baseAmountMinor: 1000000,
        savedAmountMinor: 0,
        occurredOn: '2026-12-05',
        title: 'Sueldo',
        incomePocketId: 'pkt-personal',
        paymentMethod: 'transfer',
        createdAt: NOW,
        updatedAt: NOW,
      },
      {
        id: 'inc-2',
        amountMinor: 150000,
        currency: 'COP',
        baseAmountMinor: 150000,
        savedAmountMinor: 0,
        occurredOn: '2026-12-10',
        title: 'Pago pedido PED-001',
        incomePocketId: 'pkt-business',
        paymentMethod: 'transfer',
        createdAt: NOW,
        updatedAt: NOW,
      },
      {
        id: 'inc-unassigned',
        amountMinor: 50000,
        currency: 'COP',
        baseAmountMinor: 50000,
        savedAmountMinor: 0,
        occurredOn: '2026-12-12',
        title: 'Reembolso suelto',
        paymentMethod: 'cash',
        createdAt: NOW,
        updatedAt: NOW,
      },
    ];

    const expenses: Expense[] = [
      {
        id: 'exp-1',
        totalAmountMinor: 350000,
        baseAmountMinor: 350000,
        currency: 'COP',
        occurredOn: '2026-12-08',
        merchant: 'Supermercado',
        paymentMethod: 'debit_card',
        incomePocketId: 'pkt-personal',
        source: 'manual',
        tags: [],
        allocations: [],
        createdAt: NOW,
        updatedAt: NOW,
      },
      {
        id: 'exp-2',
        totalAmountMinor: 200000,
        baseAmountMinor: 200000,
        currency: 'COP',
        occurredOn: '2026-12-11',
        merchant: 'Mayorista Harinas',
        paymentMethod: 'transfer',
        incomePocketId: 'pkt-business',
        source: 'manual',
        tags: [],
        allocations: [],
        createdAt: NOW,
        updatedAt: NOW,
      },
      {
        id: 'exp-unassigned',
        totalAmountMinor: 30000,
        baseAmountMinor: 30000,
        currency: 'COP',
        occurredOn: '2026-12-12',
        merchant: 'Café',
        paymentMethod: 'cash',
        source: 'manual',
        tags: [],
        allocations: [],
        createdAt: NOW,
        updatedAt: NOW,
      },
    ];

    const report = computeIncomePocketSummaries({
      pockets: POCKETS,
      incomes,
      expenses,
    });

    const personal = report.byPocketId.get('pkt-personal');
    expect(personal?.totalIncomesMinor).toBe(1000000);
    expect(personal?.totalExpensesMinor).toBe(350000);
    expect(personal?.balanceMinor).toBe(650000);
    expect(personal?.incomeCount).toBe(1);
    expect(personal?.expenseCount).toBe(1);

    const business = report.byPocketId.get('pkt-business');
    expect(business?.totalIncomesMinor).toBe(150000);
    expect(business?.totalExpensesMinor).toBe(200000);
    expect(business?.balanceMinor).toBe(-50000);

    expect(report.unassignedIncomesMinor).toBe(50000);
    expect(report.unassignedExpensesMinor).toBe(30000);
  });
});
