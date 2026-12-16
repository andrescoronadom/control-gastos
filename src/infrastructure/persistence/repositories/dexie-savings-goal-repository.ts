import type { SavingsGoal } from '../../../domain/models/savings-goal';
import type { ISavingsGoalRepository } from '../../../domain/ports/repositories';
import { recordSyncTombstone, type AppDatabase } from '../dexie-db';

export class DexieSavingsGoalRepository implements ISavingsGoalRepository {
  constructor(private readonly database: AppDatabase) {}

  async listAll(): Promise<SavingsGoal[]> {
    return this.database.savingsGoals.orderBy('createdAt').toArray();
  }

  async getById(id: string): Promise<SavingsGoal | undefined> {
    return this.database.savingsGoals.get(id);
  }

  async save(goal: SavingsGoal): Promise<void> {
    await this.database.savingsGoals.put(goal);
  }

  async delete(id: string): Promise<void> {
    await this.database.transaction(
      'rw',
      [this.database.savingsGoals, this.database.syncTombstones],
      async () => {
        await this.database.savingsGoals.delete(id);
        await recordSyncTombstone(this.database, 'savings_goal', id);
      },
    );
  }
}
