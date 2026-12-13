import type { RecurringTemplate } from '../../../domain/models/settings';
import type { IRecurringRepository } from '../../../domain/ports/repositories';
import type { AppDatabase } from '../dexie-db';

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
    await this.db.recurringTemplates.put(template);
  }

  async delete(id: string): Promise<void> {
    await this.db.recurringTemplates.delete(id);
  }
}
