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

/**
 * Materializa de forma idempotente los ingresos vinculados a pagos de pedidos
 * confirmados ya existentes y limpia los ingresos cuyo pago fue reembolsado.
 */
export async function backfillOrderPaymentIncomes(
  database: AppDatabase,
): Promise<number> {
  const [orders, orderPayments, incomes, tombstones] = await Promise.all([
    database.orders.toArray(),
    database.orderPayments.toArray(),
    database.incomes.toArray(),
    database.syncTombstones.toArray(),
  ]);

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

  for (const payment of orderPayments) {
    if (payment.status !== 'confirmed') {
      continue;
    }
    const order = ordersById.get(payment.orderId);
    if (!order || order.status === 'cancelled') {
      continue;
    }

    const incomeId = buildOrderPaymentIncomeId(payment.id);
    if (incomesById.has(incomeId) || incomesByPaymentId.has(payment.id)) {
      continue;
    }

    const tombstone = tombstoneByKey.get(`income:${incomeId}`);
    const paymentTs = payment.updatedAt ?? payment.createdAt;
    if (tombstone && tombstone.deletedAt >= paymentTs) {
      continue;
    }

    toPut.push(buildIncomeFromOrderPayment(order, payment));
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

  return toPut.length;
}
