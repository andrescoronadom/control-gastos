import { describe, expect, it } from 'vitest';
import type { Category } from '../models/category';
import type { Expense, ExpenseAllocation } from '../models/expense';
import type { Order, OrderPayment } from '../models/order';
import { computePnlReport } from './pnl-calculator';

const NOW = '2026-12-12T12:00:00.000Z';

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
    id: 'cat-hogar',
    name: 'Hogar',
    slug: 'hogar',
    scope: 'personal',
    color: '#38BDF8',
    icon: 'home',
    sortOrder: 2,
    isSystem: true,
    isArchived: false,
    createdAt: NOW,
  },
];

describe('pnl-calculator', () => {
  it('calcula ingresos en caja, por cobrar, margen directo y separa gastos personales salvo inclusión explícita', () => {
    const orders: Order[] = [
      {
        id: 'ord-1',
        orderNumber: 'QG-001',
        origin: 'manual',
        customerName: 'Laura Pérez',
        groupId: 'g-business',
        orderedOn: '2026-12-05',
        deliveryOn: '2026-12-08',
        items: [
          {
            description: 'Torta Chocolate',
            quantity: 1,
            unitPriceMinor: 120000,
            totalPriceMinor: 120000,
          },
        ],
        subtotalMinor: 120000,
        deliveryFeeMinor: 0,
        discountMinor: 0,
        totalAmountMinor: 120000,
        currency: 'COP',
        status: 'delivered',
        createdAt: NOW,
        updatedAt: NOW,
      },
      {
        id: 'ord-2',
        orderNumber: 'QG-002',
        origin: 'web_sheet',
        customerName: 'Pedro Díaz',
        groupId: 'g-business',
        orderedOn: '2026-12-10',
        items: [
          {
            description: 'Cupcakes x12',
            quantity: 1,
            unitPriceMinor: 80000,
            totalPriceMinor: 80000,
          },
        ],
        subtotalMinor: 80000,
        deliveryFeeMinor: 0,
        discountMinor: 0,
        totalAmountMinor: 80000,
        currency: 'COP',
        status: 'in_progress',
        createdAt: NOW,
        updatedAt: NOW,
      },
      {
        id: 'ord-cancelled',
        orderNumber: 'QG-003',
        origin: 'manual',
        customerName: 'Cancelado',
        groupId: 'g-business',
        orderedOn: '2026-12-11',
        items: [
          {
            description: 'Galletas',
            quantity: 1,
            unitPriceMinor: 50000,
            totalPriceMinor: 50000,
          },
        ],
        subtotalMinor: 50000,
        deliveryFeeMinor: 0,
        discountMinor: 0,
        totalAmountMinor: 50000,
        currency: 'COP',
        status: 'cancelled',
        createdAt: NOW,
        updatedAt: NOW,
      },
    ];

    const payments: OrderPayment[] = [
      {
        id: 'p1',
        orderId: 'ord-1',
        paidOn: '2026-12-05',
        amountMinor: 120000,
        currency: 'COP',
        paymentMethod: 'transfer',
        status: 'confirmed',
        createdAt: NOW,
      },
      {
        id: 'p2',
        orderId: 'ord-2',
        paidOn: '2026-12-10',
        amountMinor: 30000,
        currency: 'COP',
        paymentMethod: 'cash',
        status: 'confirmed',
        createdAt: NOW,
      },
      {
        id: 'p3-refunded',
        orderId: 'ord-cancelled',
        paidOn: '2026-12-11',
        amountMinor: 50000,
        currency: 'COP',
        paymentMethod: 'transfer',
        status: 'refunded',
        createdAt: NOW,
      },
    ];

    const allocations: ExpenseAllocation[] = [
      {
        id: 'al1',
        expenseId: 'exp-1',
        groupId: 'g-business',
        categoryId: 'cat-insumos',
        orderId: 'ord-1',
        amountMinor: 50000,
      },
      {
        id: 'al2',
        expenseId: 'exp-personal',
        groupId: 'g-personal',
        categoryId: 'cat-hogar',
        amountMinor: 200000,
      },
    ];

    const expenses: Expense[] = [
      {
        id: 'exp-1',
        occurredOn: '2026-12-06',
        merchant: 'Harinas S.A.',
        totalAmountMinor: 50000,
        baseAmountMinor: 50000,
        currency: 'COP',
        paymentMethod: 'transfer',
        source: 'manual',
        tags: [],
        allocations: [allocations[0]],
        createdAt: NOW,
        updatedAt: NOW,
      },
      {
        id: 'exp-personal',
        occurredOn: '2026-12-07',
        merchant: 'Arriendo Hogar',
        totalAmountMinor: 200000,
        baseAmountMinor: 200000,
        currency: 'COP',
        paymentMethod: 'transfer',
        source: 'manual',
        tags: [],
        allocations: [allocations[1]],
        createdAt: NOW,
        updatedAt: NOW,
      },
    ];

    const businessOnly = computePnlReport({
      orders,
      payments,
      expenses,
      allocations,
      categories: CATEGORIES,
      includedGroupIds: ['g-business'],
      start: '2026-12-01',
      end: '2026-12-31',
    });

    expect(businessOnly.orderCount).toBe(2);
    expect(businessOnly.summary.billedSalesMinor).toBe(200000);
    expect(businessOnly.summary.collectedRevenueMinor).toBe(150000);
    expect(businessOnly.summary.accountsReceivableMinor).toBe(50000);
    expect(businessOnly.summary.totalExpensesMinor).toBe(50000);
    expect(businessOnly.summary.cashNetProfitMinor).toBe(100000);
    expect(businessOnly.summary.projectedNetProfitMinor).toBe(150000);
    expect(businessOnly.averageTicketMinor).toBe(100000);

    const ord1Row = businessOnly.orderProfitabilities.find(
      (r) => r.orderId === 'ord-1',
    );
    expect(ord1Row?.directExpensesMinor).toBe(50000);
    expect(ord1Row?.directMarginMinor).toBe(70000);

    // Al incluir gastos personales, el resultado neto en caja pasa a pérdida (-100.000)
    const withPersonal = computePnlReport({
      orders,
      payments,
      expenses,
      allocations,
      categories: CATEGORIES,
      includedGroupIds: ['g-business', 'g-personal'],
      start: '2026-12-01',
      end: '2026-12-31',
    });

    expect(withPersonal.summary.totalExpensesMinor).toBe(250000);
    expect(withPersonal.summary.cashNetProfitMinor).toBe(-100000);
    expect(withPersonal.topExpenseCategories[0]?.categoryId).toBe('cat-hogar');
  });
});
