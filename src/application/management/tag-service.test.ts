import { afterEach, describe, expect, it } from 'vitest';
import { createId } from '../../domain/services/id';
import {
  createDatabase,
  type AppDatabase,
} from '../../infrastructure/persistence/dexie-db';
import {
  DEFAULT_GROUP_IDS,
  seedDatabase,
} from '../../infrastructure/persistence/seeds';
import {
  createTag,
  deleteTag,
  listTagsWithCounts,
  renameTag,
} from './tag-service';

const openDbs: AppDatabase[] = [];

async function setupTagDb() {
  const db = createDatabase(`test-${createId()}`);
  openDbs.push(db);
  await db.open();
  await seedDatabase(db);
  return db;
}

afterEach(async () => {
  while (openDbs.length > 0) {
    const db = openDbs.pop();
    if (db) await db.delete();
  }
});

describe('tag-service', () => {
  it('crea etiquetas, cuenta usos reales en gastos, renombra y elimina limpiamente', async () => {
    const db = await setupTagDb();

    const tag = await createTag(db, '#Deducible');
    expect(tag).toBe('deducible');

    await db.expenses.put({
      id: 'exp-tag-1',
      totalAmountMinor: 50000,
      currency: 'COP',
      baseAmountMinor: 50000,
      occurredOn: '2026-12-10',
      merchant: 'Papelería',
      paymentMethod: 'cash',
      source: 'manual',
      tags: ['deducible', 'urgente'],
      allocations: [
        {
          id: 'al-1',
          expenseId: 'exp-tag-1',
          groupId: DEFAULT_GROUP_IDS.business,
          categoryId: 'cat-insumos',
          amountMinor: 50000,
        },
      ],
      createdAt: '2026-12-10T10:00:00Z',
      updatedAt: '2026-12-10T10:00:00Z',
    });

    let list = await listTagsWithCounts(db);
    expect(list.find((i) => i.tag === 'deducible')?.usageCount).toBe(1);
    expect(list.find((i) => i.tag === 'urgente')?.usageCount).toBe(1);

    await renameTag(db, 'deducible', 'tributario');
    const expAfterRename = await db.expenses.get('exp-tag-1');
    expect(expAfterRename?.tags).toContain('tributario');
    expect(expAfterRename?.tags).not.toContain('deducible');

    await deleteTag(db, 'tributario');
    list = await listTagsWithCounts(db);
    expect(list.some((i) => i.tag === 'tributario')).toBe(false);
    expect((await db.expenses.get('exp-tag-1'))?.tags).toEqual(['urgente']);
  });
});
