import type { Category } from '../../../domain/models/category';
import type { ICategoryRepository } from '../../../domain/ports/repositories';
import { recordSyncTombstone, type AppDatabase } from '../dexie-db';

export class DexieCategoryRepository implements ICategoryRepository {
  constructor(private readonly database: AppDatabase) {}

  async listAll(): Promise<Category[]> {
    return this.database.categories.orderBy('sortOrder').toArray();
  }

  async getById(id: string): Promise<Category | undefined> {
    return this.database.categories.get(id);
  }

  async add(category: Category): Promise<void> {
    await this.database.categories.add(category);
  }

  async put(category: Category): Promise<void> {
    await this.database.categories.put({
      ...category,
      updatedAt: new Date().toISOString(),
    });
  }

  async delete(id: string): Promise<void> {
    await this.database.transaction(
      'rw',
      [this.database.categories, this.database.syncTombstones],
      async () => {
        await this.database.categories.delete(id);
        await recordSyncTombstone(this.database, 'category', id);
      },
    );
  }

  async countUsage(id: string): Promise<number> {
    const [allocationsCount, budgetsCount, recurringCount] = await Promise.all([
      this.database.allocations.where('categoryId').equals(id).count(),
      this.database.budgets
        .where('targetType')
        .equals('category')
        .and((b) => b.targetId === id)
        .count(),
      this.database.recurringTemplates
        .filter((tpl) => tpl.categoryId === id)
        .count(),
    ]);

    return allocationsCount + budgetsCount + recurringCount;
  }
}
