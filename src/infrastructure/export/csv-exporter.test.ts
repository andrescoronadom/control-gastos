import { describe, expect, it } from 'vitest';
import type { Category } from '../../domain/models/category';
import type { Expense } from '../../domain/models/expense';
import type { ExpenseGroup } from '../../domain/models/group';
import type { Order, OrderPayment } from '../../domain/models/order';
import { computePnlReport } from '../../domain/services/pnl-calculator';
import {
  buildExpensesCsv,
  buildOrderPaymentsCsv,
  buildOrdersCsv,
  buildPnlSummaryCsv,
} from './csv-exporter';

const NOW = '2026-12-12T12:00:00.000Z';

describe('csv-exporter', () => {
  const groupsById = new Map<string, ExpenseGroup>([
    [
      'g-bus',
      {
        id: 'g-bus',
        name: 'Gastos Emprendimiento',
        slug: 'emprendimiento',
        groupKind: 'business',
        color: '#0E6F55',
        icon: 'briefcase',
        isArchived: false,
        createdAt: NOW,
        updatedAt: NOW,
      },
    ],
    [
      'g-pers',
      {
        id: 'g-pers',
        name: 'Gastos Personales',
        slug: 'personales',
        groupKind: 'personal',
        color: '#38BDF8',
        icon: 'wallet',
        isArchived: false,
        createdAt: NOW,
        updatedAt: NOW,
      },
    ],
  ]);

  const categoriesById = new Map<string, Category>([
    [
      'cat-1',
      {
        id: 'cat-1',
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
    ],
  ]);

  it('genera movimientos CSV con BOM UTF-8, escapado de comas/comillas y desglose exacto de split', () => {
    const expenses: Expense[] = [
      {
        id: 'e1',
        occurredOn: '2026-12-12',
        merchant: 'Distribuidora "El Dulce", S.A.',
        totalAmountMinor: 100000,
        baseAmountMinor: 100000,
        currency: 'COP',
        paymentMethod: 'transfer',
        source: 'manual',
        tags: [],
        allocations: [
          {
            id: 'a1',
            expenseId: 'e1',
            groupId: 'g-bus',
            categoryId: 'cat-1',
            amountMinor: 60000,
            memo: 'Harina',
          },
          {
            id: 'a2',
            expenseId: 'e1',
            groupId: 'g-pers',
            categoryId: 'cat-1',
            amountMinor: 40000,
            memo: 'Café casa',
          },
        ],
        createdAt: NOW,
        updatedAt: NOW,
      },
    ];

    const csv = buildExpensesCsv(expenses, groupsById, categoriesById);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    const lines = csv.replace('\uFEFF', '').split('\r\n');
    expect(lines).toHaveLength(3);
    expect(lines[1]).toContain('"Distribuidora ""El Dulce"", S.A."');
    expect(lines[1]).toContain('60000');
    expect(lines[2]).toContain('40000');
  });

  it('genera CSV de pedidos, pagos y resumen P&L correctamente', () => {
    const order: Order = {
      id: 'o1',
      orderNumber: 'QG-101',
      origin: 'web_sheet',
      customerName: 'Ana Sofía',
      groupId: 'g-bus',
      orderedOn: '2026-12-10',
      deliveryOn: '2026-12-14',
      items: [
        {
          description: 'Torta Red Velvet',
          quantity: 1,
          unitPriceMinor: 150000,
          totalPriceMinor: 150000,
        },
      ],
      subtotalMinor: 150000,
      deliveryFeeMinor: 0,
      discountMinor: 0,
      totalAmountMinor: 150000,
      currency: 'COP',
      status: 'in_progress',
      createdAt: NOW,
      updatedAt: NOW,
    };

    const payment: OrderPayment = {
      id: 'p1',
      orderId: 'o1',
      amountMinor: 50000,
      currency: 'COP',
      paidOn: '2026-12-10',
      paymentMethod: 'transfer',
      status: 'confirmed',
      reference: 'NEQUI-99',
      createdAt: NOW,
    };

    const ordersCsv = buildOrdersCsv(
      [order],
      new Map([['o1', [payment]]]),
      groupsById,
    );
    expect(ordersCsv).toContain('QG-101');
    expect(ordersCsv).toContain('Abonado');
    expect(ordersCsv).toContain('150000,50000,100000');

    const paymentsCsv = buildOrderPaymentsCsv(
      [payment],
      new Map([['o1', order]]),
    );
    expect(paymentsCsv).toContain('NEQUI-99');
    expect(paymentsCsv).toContain('Confirmado');

    const pnlReport = computePnlReport({
      orders: [order],
      payments: [payment],
      expenses: [],
      allocations: [],
      categories: [],
      includedGroupIds: ['g-bus'],
      start: '2026-12-01',
      end: '2026-12-31',
    });

    const pnlCsv = buildPnlSummaryCsv(pnlReport, 'COP');
    expect(pnlCsv).toContain('Ingresos cobrados (caja),50000,COP');
    expect(pnlCsv).toContain('Saldo por cobrar (cartera),100000,COP');
  });
});
