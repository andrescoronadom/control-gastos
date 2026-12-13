import type { RecurringTemplate } from '../../../domain/models/settings';
import type { IRecurringRepository } from '../../../domain/ports/repositories';
import { recordSyncTombstone, type AppDatabase } from '../dexie-db';

export class DexieRecurringRepository implements IRecurringRepository {
  private readonly db: AppDatabase;

  constructor(db: AppDatabase) {
    this.db = db;
  }

  async listAll(): Promise<RecurringTemplate[]> {
    const items = await this.db.recurringTemplates.toArray();
    return items.sort((a, b) => a.nextDueOn.localeCompare(b.nextDueOn));
  }

  async getById(id: string): Promise<RecurringTemplate | undefined> {
    return this.db.recurringTemplates.get(id);
  }

  async save(template: RecurringTemplate): Promise<void> {
    await this.db.recurringTemplates.put({
      ...template,
      updatedAt: template.updatedAt ?? new Date().toISOString(),
    });
  }

  async delete(id: string): Promise<void> {
    await this.db.transaction(
      'rw',
      [this.db.recurringTemplates, this.db.syncTombstones],
      async () => {
        await this.db.recurringTemplates.delete(id);
        await recordSyncTombstone(this.db, 'recurring_template', id);
      },
    );
  }
}
