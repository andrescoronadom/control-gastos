import type { Income } from '../../../domain/models/income';
import type { IIncomeRepository } from '../../../domain/ports/repositories';
import { recordSyncTombstone, type AppDatabase } from '../dexie-db';

function sortIncomesDesc(a: Income, b: Income): number {
  const byDate = b.occurredOn.localeCompare(a.occurredOn);
  if (byDate !== 0) {
    return byDate;
  }
  return b.createdAt.localeCompare(a.createdAt);
}

export class DexieIncomeRepository implements IIncomeRepository {
  constructor(private readonly database: AppDatabase) {}

  async getById(id: string): Promise<Income | undefined> {
    return this.database.incomes.get(id);
  }

  async listAll(): Promise<Income[]> {
    const rows = await this.database.incomes.toArray();
    return rows.sort(sortIncomesDesc);
  }

  async listByDateRange(start: string, end: string): Promise<Income[]> {
    const rows = await this.database.incomes
      .where('occurredOn')
      .between(start, end, true, true)
      .toArray();
    return rows.sort(sortIncomesDesc);
  }

  async save(income: Income): Promise<void> {
    await this.database.incomes.put(income);
  }

  async delete(id: string): Promise<void> {
    await this.database.transaction(
      'rw',
      [this.database.incomes, this.database.syncTombstones],
      async () => {
        await this.database.incomes.delete(id);
        await recordSyncTombstone(this.database, 'income', id);
      },
    );
  }
}
