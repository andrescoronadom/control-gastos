import { afterEach, describe, expect, it } from 'vitest';
import { createId } from '../../domain/services/id';
import {
  createDatabase,
  type AppDatabase,
} from '../../infrastructure/persistence/dexie-db';
import { DexieCategoryRepository } from '../../infrastructure/persistence/repositories/dexie-category-repository';
import { seedDatabase } from '../../infrastructure/persistence/seeds';
import {
  archiveCategory,
  createCategory,
  deleteCategory,
  restoreCategory,
} from './category-service';

const openDbs: AppDatabase[] = [];

async function setupSeeded() {
  const database = createDatabase(`test-${createId()}`);
  openDbs.push(database);
  await database.open();
  await seedDatabase(database);
  return {
    repos: {
      categories: new DexieCategoryRepository(database),
    },
  };
}

afterEach(async () => {
  while (openDbs.length > 0) {
    const database = openDbs.pop();
    if (database) {
      await database.delete();
    }
  }
});

describe('category-service integration', () => {
  it('crea categoría con sortOrder incremental, archiva/restaura e impide eliminar categorías de sistema', async () => {
    const { repos } = await setupSeeded();

    const created = await createCategory(repos, {
      name: 'Cajas Especiales',
      scope: 'business',
      color: '#14B8A6',
      icon: 'package',
    });

    expect(created.sortOrder).toBe(12);
    expect(created.isSystem).toBe(false);

    const archived = await archiveCategory(repos, created.id);
    expect(archived.isArchived).toBe(true);

    const restored = await restoreCategory(repos, created.id);
    expect(restored.isArchived).toBe(false);

    await expect(deleteCategory(repos, 'cat-restaurante')).rejects.toThrow(
      'categorías base del sistema',
    );
  });
});
