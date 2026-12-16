import { afterEach, describe, expect, it } from 'vitest';
import type { Order, OrderPayment } from '../models/order';
import {
  createDatabase,
  type AppDatabase,
} from '../../infrastructure/persistence/dexie-db';
import { backfillOrderPaymentIncomes } from '../../infrastructure/persistence/order-payment-income-backfill';
import { DEFAULT_GROUP_IDS, seedDatabase } from '../../infrastructure/persistence/seeds';
import { createId } from './id';
import {
  buildIncomeFromOrderPayment,
  buildOrderPaymentIncomeId,
} from './order-income';

const NOW = '2026-12-15T12:00:00.000Z';
const openDbs: AppDatabase[] = [];

async function setupDb(): Promise<AppDatabase> {
  const database = createDatabase(`test-${createId()}`);
  openDbs.push(database);
  await database.open();
  await seedDatabase(database);
  return database;
}

afterEach(async () => {
  while (openDbs.length > 0) {
    const database = openDbs.pop();
    if (database) {
      await database.delete();
    }
  }
});

describe('order-income & backfillOrderPaymentIncomes', () => {
  it('mapea un OrderPayment confirmado a Income sin grupo y con trazabilidad', () => {
    const order: Order = {
      id: 'ord-1',
      orderNumber: 'PED-010',
      origin: 'manual',
      customerName: 'Juliana Gómez',
      groupId: DEFAULT_GROUP_IDS.business,
      items: [
        {
          description: 'Torta de chocolate',
          quantity: 1,
          unitPriceMinor: 80000,
          totalPriceMinor: 80000,
        },
      ],
      subtotalMinor: 80000,
      deliveryFeeMinor: 10000,
      discountMinor: 0,
      totalAmountMinor: 90000,
      currency: 'COP',
      orderedOn: '2026-12-15',
      status: 'pending',
      createdAt: NOW,
      updatedAt: NOW,
    };

    const payment: OrderPayment = {
      id: 'pay-1',
      orderId: 'ord-1',
      amountMinor: 90000,
      deliveryFeeMinor: 10000,
      currency: 'COP',
      paidOn: '2026-12-15',
      paymentMethod: 'transfer',
      status: 'confirmed',
      reference: 'Nequi 9876',
      note: 'Pago completo',
      createdAt: NOW,
    };

    const income = buildIncomeFromOrderPayment(order, payment);

    expect(income.id).toBe(buildOrderPaymentIncomeId('pay-1'));
    expect(income.amountMinor).toBe(90000);
    expect(income.baseAmountMinor).toBe(90000);
    expect(income.currency).toBe('COP');
    expect(income.occurredOn).toBe('2026-12-15');
    expect(income.title).toBe('Pago pedido PED-010 · Juliana Gómez');
    expect(income.sourceTag).toBe('pedido');
    expect(income.groupId).toBeUndefined();
    expect(income.paymentMethod).toBe('transfer');
    expect(income.includeInPnl).toBe(true);
    expect(income.orderId).toBe('ord-1');
    expect(income.orderPaymentId).toBe('pay-1');
    expect(income.note).toMatch(
      /^Incluye domicilio: \$\s?10\.000 · Ref: Nequi 9876 · Pago completo$/,
    );
  });

  it('materializa ingresos históricos de forma idempotente y limpia reembolsos pendientes', async () => {
    const database = await setupDb();

    await database.orders.bulkPut([
      {
        id: 'ord-active',
        orderNumber: 'PED-001',
        origin: 'manual',
        customerName: 'Cliente Activo',
        groupId: DEFAULT_GROUP_IDS.business,
        items: [
          {
            description: 'Cupcakes',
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
        orderedOn: '2026-12-10',
        status: 'in_progress',
        createdAt: NOW,
        updatedAt: NOW,
      },
      {
        id: 'ord-cancelled',
        orderNumber: 'PED-002',
        origin: 'manual',
        customerName: 'Cliente Cancelado',
        groupId: DEFAULT_GROUP_IDS.business,
        items: [
          {
            description: 'Galletas',
            quantity: 1,
            unitPriceMinor: 40000,
            totalPriceMinor: 40000,
          },
        ],
        subtotalMinor: 40000,
        deliveryFeeMinor: 0,
        discountMinor: 0,
        totalAmountMinor: 40000,
        currency: 'COP',
        orderedOn: '2026-12-10',
        status: 'cancelled',
        createdAt: NOW,
        updatedAt: NOW,
      },
    ]);

    await database.orderPayments.bulkPut([
      {
        id: 'pay-ok',
        orderId: 'ord-active',
        amountMinor: 50000,
        currency: 'COP',
        paidOn: '2026-12-10',
        paymentMethod: 'transfer',
        status: 'confirmed',
        createdAt: NOW,
      },
      {
        id: 'pay-refunded',
        orderId: 'ord-active',
        amountMinor: 15000,
        currency: 'COP',
        paidOn: '2026-12-11',
        paymentMethod: 'cash',
        status: 'refunded',
        createdAt: NOW,
      },
      {
        id: 'pay-cancelled-order',
        orderId: 'ord-cancelled',
        amountMinor: 40000,
        currency: 'COP',
        paidOn: '2026-12-10',
        paymentMethod: 'cash',
        status: 'confirmed',
        createdAt: NOW,
      },
    ]);

    // Simular un ingreso huérfano cuyo pago ya figura reembolsado
    await database.incomes.put({
      id: buildOrderPaymentIncomeId('pay-refunded'),
      amountMinor: 15000,
      currency: 'COP',
      baseAmountMinor: 15000,
      savedAmountMinor: 0,
      occurredOn: '2026-12-11',
      title: 'Pago pedido PED-001 · Cliente Activo',
      sourceTag: 'pedido',
      paymentMethod: 'cash',
      includeInPnl: true,
      orderId: 'ord-active',
      orderPaymentId: 'pay-refunded',
      createdAt: NOW,
      updatedAt: NOW,
    });

    const createdCount = await backfillOrderPaymentIncomes(database);
    expect(createdCount).toBe(1);

    const allIncomes = await database.incomes.toArray();
    expect(allIncomes).toHaveLength(1);
    expect(allIncomes[0]?.id).toBe(buildOrderPaymentIncomeId('pay-ok'));
    expect(allIncomes[0]?.groupId).toBeUndefined();
    expect(await database.syncTombstones.get(`income:${buildOrderPaymentIncomeId('pay-refunded')}`)).toBeDefined();

    // Idempotente en segunda ejecución
    const secondRun = await backfillOrderPaymentIncomes(database);
    expect(secondRun).toBe(0);
    expect(await database.incomes.count()).toBe(1);
  });
});
