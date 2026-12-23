import type { OrderPaymentRecordStatus } from '../../../domain/models/common';
import type { ExpenseAllocation } from '../../../domain/models/expense';
import type { Order, OrderPayment } from '../../../domain/models/order';
import type { ReceiptAttachment } from '../../../domain/models/receipt';
import type { IOrderRepository } from '../../../domain/ports/repositories';
import { buildOrderPaymentIncomeId } from '../../../domain/services/order-income';
import { recordSyncTombstone, type AppDatabase } from '../dexie-db';

function sortOrdersDesc(a: Order, b: Order): number {
  const dateA = a.deliveryOn ?? a.orderedOn;
  const dateB = b.deliveryOn ?? b.orderedOn;
  const byDate = dateB.localeCompare(dateA);
  if (byDate !== 0) return byDate;
  return b.createdAt.localeCompare(a.createdAt);
}

export class DexieOrderRepository implements IOrderRepository {
  constructor(private readonly database: AppDatabase) {}

  async listAll(): Promise<Order[]> {
    const rows = await this.database.orders.toArray();
    return rows.sort(sortOrdersDesc);
  }

  async getById(id: string): Promise<Order | undefined> {
    return this.database.orders.get(id);
  }

  async getByExternalId(externalId: string): Promise<Order | undefined> {
    return this.database.orders.where('externalId').equals(externalId).first();
  }

  async save(order: Order): Promise<void> {
    await this.database.orders.put(order);
  }

  async saveMany(orders: Order[]): Promise<void> {
    if (orders.length === 0) return;
    await this.database.orders.bulkPut(orders);
  }

  async delete(id: string): Promise<void> {
    await this.database.transaction(
      'rw',
      [
        this.database.orders,
        this.database.orderPayments,
        this.database.receipts,
        this.database.incomes,
        this.database.syncTombstones,
      ],
      async () => {
        const payments = await this.database.orderPayments
          .where('orderId')
          .equals(id)
          .toArray();
        for (const p of payments) {
          if (p.receiptId) {
            await this.database.receipts.delete(p.receiptId);
          }
          const linkedIncomeId = buildOrderPaymentIncomeId(p.id);
          if (await this.database.incomes.get(linkedIncomeId)) {
            await this.database.incomes.delete(linkedIncomeId);
            await recordSyncTombstone(this.database, 'income', linkedIncomeId);
          }
        }
        await this.database.orderPayments.where('orderId').equals(id).delete();
        await this.database.orders.delete(id);
      },
    );
  }

  async listPaymentsByOrder(orderId: string): Promise<OrderPayment[]> {
    const rows = await this.database.orderPayments
      .where('orderId')
      .equals(orderId)
      .toArray();
    return rows.sort((a, b) => b.paidOn.localeCompare(a.paidOn));
  }

  async listAllPayments(): Promise<OrderPayment[]> {
    return this.database.orderPayments.toArray();
  }

  async getPaymentById(paymentId: string): Promise<OrderPayment | undefined> {
    return this.database.orderPayments.get(paymentId);
  }

  async savePayment(
    payment: OrderPayment,
    receipt?: ReceiptAttachment,
  ): Promise<void> {
    await this.database.transaction(
      'rw',
      this.database.orderPayments,
      this.database.receipts,
      async () => {
        if (receipt) {
          await this.database.receipts.put(receipt);
        }
        await this.database.orderPayments.put(payment);
      },
    );
  }

  async updatePaymentStatus(
    paymentId: string,
    status: OrderPaymentRecordStatus,
  ): Promise<void> {
    await this.database.orderPayments.update(paymentId, {
      status,
      updatedAt: new Date().toISOString(),
    });
  }

  async listDirectAllocationsByOrder(
    orderId: string,
  ): Promise<ExpenseAllocation[]> {
    return this.database.allocations.where('orderId').equals(orderId).toArray();
  }

  async getNextManualOrderNumber(): Promise<string> {
    const manuals = await this.database.orders
      .where('origin')
      .equals('manual')
      .toArray();

    let maxNum = 0;
    for (const order of manuals) {
      const match = /^PED-(\d+)$/i.exec(order.orderNumber);
      if (match) {
        const num = Number.parseInt(match[1], 10);
        if (num > maxNum) maxNum = num;
      }
    }

    const next = maxNum + 1;
    return `PED-${String(next).padStart(3, '0')}`;
  }
}
