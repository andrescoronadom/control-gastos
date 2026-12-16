import type { Income } from '../../domain/models/income';
import {
  buildIncomeFromOrderPayment,
  buildOrderPaymentIncomeId,
} from '../../domain/services/order-income';
import {
  recordSyncTombstone,
  type AppDatabase,
  type SyncTombstone,
} from './dexie-db';
import { DEFAULT_POCKET_IDS } from './seeds';

/**
 * Materializa de forma idempotente los ingresos vinculados a pagos de pedidos
 * confirmados ya existentes, asigna la bolsa de negocio por defecto si falta,
 * y limpia los ingresos cuyo pago fue reembolsado.
 */
export async function backfillOrderPaymentIncomes(
  database: AppDatabase,
): Promise<number> {
  const [orders, orderPayments, incomes, tombstones, pockets] = await Promise.all([
    database.orders.toArray(),
    database.orderPayments.toArray(),
    database.incomes.toArray(),
    database.syncTombstones.toArray(),
    database.incomePockets.toArray(),
  ]);

  const activeBusinessPocket =
    pockets.find((p) => !p.isArchived && p.kind === 'business') ??
    pockets.find((p) => p.id === DEFAULT_POCKET_IDS.business && !p.isArchived);
  const businessPocketId = activeBusinessPocket?.id;

  const ordersById = new Map(orders.map((o) => [o.id, o]));
  const paymentsById = new Map(orderPayments.map((p) => [p.id, p]));
  const incomesById = new Map(incomes.map((inc) => [inc.id, inc]));
  const incomesByPaymentId = new Map<string, Income>();
  for (const inc of incomes) {
    if (inc.orderPaymentId) {
      incomesByPaymentId.set(inc.orderPaymentId, inc);
    }
  }
  const tombstoneByKey = new Map<string, SyncTombstone>(
    tombstones.map((t) => [t.key, t]),
  );

  const toPut: Income[] = [];
  const toDeleteIds: string[] = [];
  let createdCount = 0;

  for (const payment of orderPayments) {
    if (payment.status !== 'confirmed') {
      continue;
    }
    const order = ordersById.get(payment.orderId);
    if (!order || order.status === 'cancelled') {
      continue;
    }

    const incomeId = buildOrderPaymentIncomeId(payment.id);
    const existing =
      incomesById.get(incomeId) ?? incomesByPaymentId.get(payment.id);
    if (existing) {
      if (!existing.incomePocketId && businessPocketId) {
        toPut.push({
          ...existing,
          incomePocketId: businessPocketId,
          updatedAt: new Date().toISOString(),
        });
      }
      continue;
    }

    const tombstone = tombstoneByKey.get(`income:${incomeId}`);
    const paymentTs = payment.updatedAt ?? payment.createdAt;
    if (tombstone && tombstone.deletedAt >= paymentTs) {
      continue;
    }

    toPut.push(buildIncomeFromOrderPayment(order, payment, businessPocketId));
    createdCount += 1;
  }

  for (const inc of incomes) {
    if (!inc.orderPaymentId) {
      continue;
    }
    const payment = paymentsById.get(inc.orderPaymentId);
    if (payment && payment.status === 'refunded') {
      toDeleteIds.push(inc.id);
    }
  }

  if (toPut.length > 0 || toDeleteIds.length > 0) {
    await database.transaction(
      'rw',
      [database.incomes, database.syncTombstones],
      async () => {
        if (toPut.length > 0) {
          await database.incomes.bulkPut(toPut);
        }
        for (const deleteId of toDeleteIds) {
          await database.incomes.delete(deleteId);
          await recordSyncTombstone(database, 'income', deleteId);
        }
      },
    );
  }

  return createdCount;
}
