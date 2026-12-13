import type { AppSettings } from '../../../domain/models/settings';
import type { ISettingsRepository } from '../../../domain/ports/repositories';
import type { AppDatabase } from '../dexie-db';
import { DEFAULT_SETTINGS } from '../seeds';

export class DexieSettingsRepository implements ISettingsRepository {
  constructor(private readonly database: AppDatabase) {}

  async get(): Promise<AppSettings> {
    const existing = await this.database.settings.get('singleton');
    if (existing) {
      return existing;
    }
    const created: AppSettings = { ...DEFAULT_SETTINGS };
    await this.database.settings.put(created);
    return created;
  }

  async update(
    patch: Partial<Omit<AppSettings, 'id'>>,
  ): Promise<AppSettings> {
    const current = await this.get();
    const updated: AppSettings = {
      ...current,
      ...patch,
      id: 'singleton',
    };
    await this.database.settings.put(updated);
    return updated;
  }
}
