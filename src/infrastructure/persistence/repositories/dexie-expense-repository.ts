import type { Expense } from '../../../domain/models/expense';
import type { ReceiptAttachment } from '../../../domain/models/receipt';
import type { IExpenseRepository } from '../../../domain/ports/repositories';
import { recordSyncTombstone, type AppDatabase } from '../dexie-db';

function sortExpensesDesc(a: Expense, b: Expense): number {
  const byDate = b.occurredOn.localeCompare(a.occurredOn);
  if (byDate !== 0) {
    return byDate;
  }
  return b.createdAt.localeCompare(a.createdAt);
}

export class DexieExpenseRepository implements IExpenseRepository {
  constructor(private readonly database: AppDatabase) {}

  async getById(id: string): Promise<Expense | undefined> {
    return this.database.expenses.get(id);
  }

  async listByDateRange(start: string, end: string): Promise<Expense[]> {
    const rows = await this.database.expenses
      .where('occurredOn')
      .between(start, end, true, true)
      .toArray();
    return rows.sort(sortExpensesDesc);
  }

  async listRecent(limit: number): Promise<Expense[]> {
    const fetchCap = Math.max(limit * 3, 25);
    const rows = await this.database.expenses
      .orderBy('occurredOn')
      .reverse()
      .limit(fetchCap)
      .toArray();
    return rows.sort(sortExpensesDesc).slice(0, limit);
  }

  async save(expense: Expense): Promise<void> {
    await this.database.transaction(
      'rw',
      this.database.expenses,
      this.database.allocations,
      async () => {
        await this.database.expenses.put(expense);
        await this.database.allocations
          .where('expenseId')
          .equals(expense.id)
          .delete();
        if (expense.allocations.length > 0) {
          await this.database.allocations.bulkAdd(expense.allocations);
        }
      },
    );
  }

  async saveWithReceipt(
    expense: Expense,
    receipt: ReceiptAttachment,
  ): Promise<void> {
    await this.database.transaction(
      'rw',
      this.database.expenses,
      this.database.allocations,
      this.database.receipts,
      async () => {
        await this.database.receipts.put(receipt);
        await this.database.expenses.put(expense);
        await this.database.allocations
          .where('expenseId')
          .equals(expense.id)
          .delete();
        if (expense.allocations.length > 0) {
          await this.database.allocations.bulkAdd(expense.allocations);
        }
      },
    );
  }

  async delete(id: string): Promise<void> {
    await this.database.transaction(
      'rw',
      [
        this.database.expenses,
        this.database.allocations,
        this.database.receipts,
        this.database.syncTombstones,
      ],
      async () => {
        const existing = await this.database.expenses.get(id);
        await this.database.allocations
          .where('expenseId')
          .equals(id)
          .delete();
        if (existing?.receiptId) {
          await this.database.receipts.delete(existing.receiptId);
          await recordSyncTombstone(
            this.database,
            'receipt_meta',
            existing.receiptId,
          );
        }
        await this.database.expenses.delete(id);
        await recordSyncTombstone(this.database, 'expense', id);
      },
    );
  }
}
