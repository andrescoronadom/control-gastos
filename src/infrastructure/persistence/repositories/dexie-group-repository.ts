import type { ExpenseGroup } from '../../../domain/models/group';
import type { IGroupRepository } from '../../../domain/ports/repositories';
import { recordSyncTombstone, type AppDatabase } from '../dexie-db';

export class DexieGroupRepository implements IGroupRepository {
  constructor(private readonly database: AppDatabase) {}

  async listAll(): Promise<ExpenseGroup[]> {
    const items = await this.database.groups.toArray();
    return items.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  async getById(id: string): Promise<ExpenseGroup | undefined> {
    return this.database.groups.get(id);
  }

  async add(group: ExpenseGroup): Promise<void> {
    await this.database.groups.add(group);
  }

  async put(group: ExpenseGroup): Promise<void> {
    await this.database.groups.put(group);
  }

  async delete(id: string): Promise<void> {
    await this.database.transaction(
      'rw',
      [this.database.groups, this.database.syncTombstones],
      async () => {
        await this.database.groups.delete(id);
        await recordSyncTombstone(this.database, 'group', id);
      },
    );
  }

  async countUsage(id: string): Promise<number> {
    const [allocationsCount, ordersCount, budgetsCount, recurringCount] =
      await Promise.all([
        this.database.allocations.where('groupId').equals(id).count(),
        this.database.orders.where('groupId').equals(id).count(),
        this.database.budgets
          .where('targetType')
          .equals('group')
          .and((b) => b.targetId === id)
          .count(),
        this.database.recurringTemplates
          .filter((tpl) => tpl.groupId === id)
          .count(),
      ]);

    return allocationsCount + ordersCount + budgetsCount + recurringCount;
  }
}
