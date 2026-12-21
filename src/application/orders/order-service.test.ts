import { afterEach, describe, expect, it } from 'vitest';
import type { IOrderSyncAdapter } from '../../domain/ports/order-sync';
import { createId } from '../../domain/services/id';
import { calculateOrderBalance } from '../../domain/services/order-balance';
import {
  createDatabase,
  type AppDatabase,
} from '../../infrastructure/persistence/dexie-db';
import { DexieCategoryRepository } from '../../infrastructure/persistence/repositories/dexie-category-repository';
import { DexieExpenseRepository } from '../../infrastructure/persistence/repositories/dexie-expense-repository';
import { DexieGroupRepository } from '../../infrastructure/persistence/repositories/dexie-group-repository';
import { DexieIncomePocketRepository } from '../../infrastructure/persistence/repositories/dexie-income-pocket-repository';
import { DexieIncomeRepository } from '../../infrastructure/persistence/repositories/dexie-income-repository';
import { DexieOrderRepository } from '../../infrastructure/persistence/repositories/dexie-order-repository';
import { DexieSettingsRepository } from '../../infrastructure/persistence/repositories/dexie-settings-repository';
import {
  DEFAULT_GROUP_IDS,
  DEFAULT_POCKET_IDS,
  seedDatabase,
} from '../../infrastructure/persistence/seeds';
import { createExpense } from '../expenses/expense-service';
import {
  createOrder,
  refundOrderPayment,
  registerOrderPayment,
  updateOrderStatus,
} from './order-service';
import { syncOrdersFromSheet } from './sync-orders';

const openDbs: AppDatabase[] = [];

async function setupSeeded() {
  const database = createDatabase(`test-${createId()}`);
  openDbs.push(database);
  await database.open();
  await seedDatabase(database);
  return {
    database,
    repos: {
      orders: new DexieOrderRepository(database),
      expenses: new DexieExpenseRepository(database),
      incomes: new DexieIncomeRepository(database),
      incomePockets: new DexieIncomePocketRepository(database),
      groups: new DexieGroupRepository(database),
      categories: new DexieCategoryRepository(database),
      settings: new DexieSettingsRepository(database),
    },
  };
}

afterEach(async () => {
  while (openDbs.length > 0) {
    const database = openDbs.pop();
    if (database) {
      await database.delete();
    }
  }
});

describe('order-service & sync-orders integration', () => {
  it('crea pedido sin indicar grupo (asigna negocio por defecto), registra abonos parciales con comprobante, vincula gasto directo y reembolsa', async () => {
    const { database, repos } = await setupSeeded();

    const order = await createOrder(repos, {
      customerName: 'Ana Martínez',
      orderedOn: '2026-12-10',
      deliveryOn: '2026-12-12',
      items: [
        {
          description: 'Caja galletas',
          quantity: 2,
          unitPriceMinor: 50000,
          totalPriceMinor: 100000,
        },
      ],
      deliveryFeeMinor: 10000,
      discountMinor: 0,
    });

    expect(order.groupId).toBe(DEFAULT_GROUP_IDS.business);

    expect(order.orderNumber).toBe('PED-001');
    expect(order.totalAmountMinor).toBe(110000);

    const { payment: p1 } = await registerOrderPayment(
      repos,
      order.id,
      {
        amountMinor: 55000,
        paidOn: '2026-12-10',
        paymentMethod: 'transfer',
        reference: 'Nequi 123',
      },
      {
        receiptCompressed: {
          blob: new Blob(['transfer-proof'], { type: 'image/webp' }),
          mimeType: 'image/webp',
          sizeBytes: 42000,
          width: 600,
          height: 900,
        },
      },
    );

    expect(p1.receiptId).toBeTruthy();
    expect(await database.receipts.count()).toBe(1);
    const firstLinkedIncome = await database.incomes.get(`inc-op-${p1.id}`);
    expect(firstLinkedIncome).toBeDefined();
    expect(firstLinkedIncome?.orderId).toBe(order.id);
    expect(firstLinkedIncome?.orderPaymentId).toBe(p1.id);
    expect(firstLinkedIncome?.amountMinor).toBe(55000);
    expect(firstLinkedIncome?.sourceTag).toBe('pedido');
    expect(firstLinkedIncome?.groupId).toBeUndefined();
    expect(firstLinkedIncome?.incomePocketId).toBe(DEFAULT_POCKET_IDS.business);

    const { payment: p2 } = await registerOrderPayment(repos, order.id, {
      amountMinor: 55000,
      paidOn: '2026-12-12',
      paymentMethod: 'cash',
    });
    expect(await database.incomes.count()).toBe(2);
    expect((await database.incomes.get(`inc-op-${p2.id}`))?.amountMinor).toBe(55000);

    await createExpense(
      repos,
      {
        amountMinor: 35000,
        occurredOn: '2026-12-11',
        merchant: 'Empaques Dulces',
        paymentMethod: 'cash',
        groupId: DEFAULT_GROUP_IDS.business,
        categoryId: 'cat-empaques',
        orderId: order.id,
      },
      { today: '2026-12-12' },
    );

    const directAllocs = await repos.orders.listDirectAllocationsByOrder(
      order.id,
    );
    const payments = await repos.orders.listPaymentsByOrder(order.id);
    const prof = calculateOrderBalance(
      order,
      payments,
      directAllocs.reduce((s, a) => s + a.amountMinor, 0),
    );

    expect(prof.paidConfirmedMinor).toBe(110000);
    expect(prof.balanceDueMinor).toBe(0);
    expect(prof.paymentStatus).toBe('paid');
    expect(prof.directExpensesMinor).toBe(35000);
    expect(prof.directMarginMinor).toBe(75000);

    await refundOrderPayment(repos, p1.id);
    expect(await database.incomes.get(`inc-op-${p1.id}`)).toBeUndefined();
    expect(await database.syncTombstones.get(`income:inc-op-${p1.id}`)).toBeDefined();
    expect(await database.incomes.get(`inc-op-${p2.id}`)).toBeDefined();

    await updateOrderStatus(repos, order.id, 'cancelled', {
      refundConfirmedPayments: true,
    });
    const afterCancel = await repos.orders.listPaymentsByOrder(order.id);
    expect(afterCancel.every((p) => p.status === 'refunded')).toBe(true);
    expect(await database.incomes.count()).toBe(0);
  });

  it('sincroniza pedidos desde Sheets de forma idempotente sin duplicar y preservando abonos locales', async () => {
    const { database, repos } = await setupSeeded();
    await repos.settings.update({
      sheetsWebAppUrl: 'https://script.google.com/macros/s/test/exec',
      sheetsApiToken: 'token-ok',
    });

    const mockAdapter: IOrderSyncAdapter = {
      async fetchOrders() {
        return [
          {
            externalId: 'QG-20261212-11223344',
            orderedOn: '2026-12-12',
            customerName: 'Carlos Ruiz',
            totalAmountMinor: 80000,
            externalStatusRaw: 'Pendiente Pago',
            items: [
              {
                description: 'Budín navideño',
                quantity: 1,
                unitPriceMinor: 80000,
                totalPriceMinor: 80000,
              },
            ],
          },
        ];
      },
      async updateOrderStatus() {},
      async recordOrderPayment() {},
      async testConnection() {
        return { count: 1 };
      },
    };

    const firstSync = await syncOrdersFromSheet({
      repos,
      syncAdapter: mockAdapter,
    });
    expect(firstSync.imported).toBe(1);
    expect(await database.orders.count()).toBe(1);

    const syncedOrder = (await repos.orders.listAll())[0];
    await registerOrderPayment(repos, syncedOrder.id, {
      amountMinor: 40000,
      paidOn: '2026-12-12',
      paymentMethod: 'transfer',
    });

    const secondSync = await syncOrdersFromSheet({
      repos,
      syncAdapter: mockAdapter,
    });
    expect(secondSync.imported).toBe(0);
    expect(secondSync.updated).toBe(1);
    expect(await database.orders.count()).toBe(1);
    expect(await repos.orders.listPaymentsByOrder(syncedOrder.id)).toHaveLength(
      1,
    );
  });

  it('discrimina el domicilio en pagos de pedidos web sin marcar Excedido y preserva el ajuste al re-sincronizar Sheets', async () => {
    const { repos } = await setupSeeded();
    await repos.settings.update({
      sheetsWebAppUrl: 'https://script.google.com/macros/s/test/exec',
      sheetsApiToken: 'token-ok',
    });

    const mockAdapter: IOrderSyncAdapter = {
      async fetchOrders() {
        return [
          {
            externalId: 'QG-20261213-DELIV01',
            orderedOn: '2026-12-13',
            customerName: 'Marta Vélez',
            deliveryMethod: 'Domicilio',
            deliveryAddress: 'Cra 43A # 30-15',
            totalAmountMinor: 80000,
            externalStatusRaw: 'Pendiente Pago',
            items: [
              {
                description: 'Torta Vainilla',
                quantity: 1,
                unitPriceMinor: 80000,
                totalPriceMinor: 80000,
              },
            ],
          },
        ];
      },
      async updateOrderStatus() {},
      async recordOrderPayment() {},
      async testConnection() {
        return { count: 1 };
      },
    };

    await syncOrdersFromSheet({ repos, syncAdapter: mockAdapter });
    const webOrder = (await repos.orders.listAll())[0];
    expect(webOrder.deliveryFeeMinor).toBe(0);
    expect(webOrder.totalAmountMinor).toBe(80000);

    const { payment } = await registerOrderPayment(repos, webOrder.id, {
      amountMinor: 92000,
      deliveryFeeMinor: 12000,
      paidOn: '2026-12-13',
      paymentMethod: 'transfer',
    });

    expect(payment.deliveryFeeMinor).toBe(12000);

    const updatedOrder = await repos.orders.getById(webOrder.id);
    expect(updatedOrder?.deliveryFeeMinor).toBe(12000);
    expect(updatedOrder?.totalAmountMinor).toBe(92000);

    const payments = await repos.orders.listPaymentsByOrder(webOrder.id);
    const balance = calculateOrderBalance(updatedOrder!, payments);
    expect(balance.paymentStatus).toBe('paid');
    expect(balance.paidDeliveryFeeMinor).toBe(12000);
    expect(balance.remainingDeliveryFeeMinor).toBe(0);

    await syncOrdersFromSheet({ repos, syncAdapter: mockAdapter });
    const afterResync = await repos.orders.getById(webOrder.id);
    expect(afterResync?.deliveryFeeMinor).toBe(12000);
    expect(afterResync?.totalAmountMinor).toBe(92000);
    const balanceAfterResync = calculateOrderBalance(afterResync!, payments);
    expect(balanceAfterResync.paymentStatus).toBe('paid');
  });

  it('aplica descuento al registrar pago, ajusta el total del pedido y lo preserva al re-sincronizar Sheets', async () => {
    const { database, repos } = await setupSeeded();
    await repos.settings.update({
      sheetsWebAppUrl: 'https://script.google.com/macros/s/test/exec',
      sheetsApiToken: 'token-ok',
    });

    const mockAdapter: IOrderSyncAdapter = {
      async fetchOrders() {
        return [
          {
            externalId: 'QG-20261221-DISC01',
            orderedOn: '2026-12-21',
            customerName: 'Laura Gómez',
            totalAmountMinor: 100000,
            externalStatusRaw: 'Pendiente Pago',
            items: [
              {
                description: 'Torta Chocolate',
                quantity: 1,
                unitPriceMinor: 100000,
                totalPriceMinor: 100000,
              },
            ],
          },
        ];
      },
      async updateOrderStatus() {},
      async recordOrderPayment() {},
      async testConnection() {
        return { count: 1 };
      },
    };

    await syncOrdersFromSheet({ repos, syncAdapter: mockAdapter });
    const webOrder = (await repos.orders.listAll())[0];

    const { payment, income } = await registerOrderPayment(repos, webOrder.id, {
      amountMinor: 85000,
      discountMinor: 15000,
      paidOn: '2026-12-21',
      paymentMethod: 'transfer',
    });

    expect(payment.amountMinor).toBe(85000);
    expect(payment.discountMinor).toBe(15000);
    expect(income.amountMinor).toBe(85000);
    expect(income.note).toContain('Descuento:');

    const updatedOrder = await repos.orders.getById(webOrder.id);
    expect(updatedOrder?.discountMinor).toBe(15000);
    expect(updatedOrder?.totalAmountMinor).toBe(85000);

    const payments = await repos.orders.listPaymentsByOrder(webOrder.id);
    const balance = calculateOrderBalance(updatedOrder!, payments);
    expect(balance.paymentStatus).toBe('paid');
    expect(balance.balanceDueMinor).toBe(0);

    await syncOrdersFromSheet({ repos, syncAdapter: mockAdapter });
    const afterResync = await repos.orders.getById(webOrder.id);
    expect(afterResync?.discountMinor).toBe(15000);
    expect(afterResync?.totalAmountMinor).toBe(85000);
    expect(await database.incomes.count()).toBe(1);
  });
});
