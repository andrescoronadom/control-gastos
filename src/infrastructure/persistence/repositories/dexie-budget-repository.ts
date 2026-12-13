import type { Budget } from '../../../domain/models/budget';
import type { IBudgetRepository } from '../../../domain/ports/repositories';
import { recordSyncTombstone, type AppDatabase } from '../dexie-db';

export class DexieBudgetRepository implements IBudgetRepository {
  private readonly db: AppDatabase;

  constructor(db: AppDatabase) {
    this.db = db;
  }

  async listAll(): Promise<Budget[]> {
    const items = await this.db.budgets.toArray();
    return items.sort((a, b) => a.name.localeCompare(b.name, 'es'));
  }

  async listActive(): Promise<Budget[]> {
    const all = await this.listAll();
    return all.filter((b) => b.isActive);
  }

  async getById(id: string): Promise<Budget | undefined> {
    return this.db.budgets.get(id);
  }

  async save(budget: Budget): Promise<void> {
    await this.db.budgets.put(budget);
  }

  async delete(id: string): Promise<void> {
    await this.db.transaction(
      'rw',
      [this.db.budgets, this.db.syncTombstones],
      async () => {
        await this.db.budgets.delete(id);
        await recordSyncTombstone(this.db, 'budget', id);
      },
    );
  }
}
