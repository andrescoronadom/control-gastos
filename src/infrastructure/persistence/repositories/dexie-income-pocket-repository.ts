import type { IncomePocket } from '../../../domain/models/income-pocket';
import type { IIncomePocketRepository } from '../../../domain/ports/repositories';
import { recordSyncTombstone, type AppDatabase } from '../dexie-db';

export class DexieIncomePocketRepository implements IIncomePocketRepository {
  constructor(private readonly database: AppDatabase) {}

  async listAll(): Promise<IncomePocket[]> {
    const rows = await this.database.incomePockets.toArray();
    return rows.sort((a, b) => {
      if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
      return a.name.localeCompare(b.name, 'es');
    });
  }

  async getById(id: string): Promise<IncomePocket | undefined> {
    return this.database.incomePockets.get(id);
  }

  async save(pocket: IncomePocket): Promise<void> {
    await this.database.incomePockets.put(pocket);
  }

  async delete(id: string): Promise<void> {
    await this.database.transaction(
      'rw',
      [this.database.incomePockets, this.database.syncTombstones],
      async () => {
        await this.database.incomePockets.delete(id);
        await recordSyncTombstone(this.database, 'income_pocket', id);
      },
    );
  }

  async countUsage(pocketId: string): Promise<number> {
    const [incomes, expenses] = await Promise.all([
      this.database.incomes.toArray(),
      this.database.expenses.toArray(),
    ]);
    let count = 0;
    for (const inc of incomes) {
      if (inc.incomePocketId === pocketId) count += 1;
    }
    for (const exp of expenses) {
      if (exp.incomePocketId === pocketId) count += 1;
    }
    return count;
  }
}
