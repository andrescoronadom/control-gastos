import { afterEach, describe, expect, it } from 'vitest';
import { createId } from '../../domain/services/id';
import { createDatabase, type AppDatabase } from './dexie-db';
import { DEFAULT_GROUP_IDS, DEFAULT_POCKET_IDS, seedDatabase } from './seeds';

const openDbs: AppDatabase[] = [];

function newTestDb(): AppDatabase {
  const database = createDatabase(`test-${createId()}`);
  openDbs.push(database);
  return database;
}

afterEach(async () => {
  while (openDbs.length > 0) {
    const database = openDbs.pop();
    if (database) {
      await database.delete();
    }
  }
});

describe('seedDatabase', () => {
  it('siembra 3 grupos, 11 categorías y settings singleton de forma idempotente', async () => {
    const database = newTestDb();
    await database.open();

    await seedDatabase(database);
    await seedDatabase(database);

    const groups = await database.groups.toArray();
    const categories = await database.categories.orderBy('sortOrder').toArray();
    const pockets = await database.incomePockets.orderBy('sortOrder').toArray();
    const settings = await database.settings.get('singleton');

    expect(groups).toHaveLength(3);
    expect(categories).toHaveLength(11);
    expect(pockets).toHaveLength(3);
    expect(pockets.map((p) => p.id)).toEqual([
      DEFAULT_POCKET_IDS.personal,
      DEFAULT_POCKET_IDS.business,
      DEFAULT_POCKET_IDS.savings,
    ]);
    expect(settings).toMatchObject({
      id: 'singleton',
      baseCurrency: 'COP',
      defaultGroupId: DEFAULT_GROUP_IDS.personal,
      ocrProvider: 'tesseract',
      sheetsWriteBackEnabled: false,
    });
    expect(categories.map((c) => c.slug)).toContain('restaurante');
    expect(categories.map((c) => c.slug)).toContain('medicamentos');
    expect(categories.map((c) => c.slug)).toContain('recreacion');
  });
});
