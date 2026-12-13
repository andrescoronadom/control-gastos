import { afterEach, describe, expect, it } from 'vitest';
import { createId } from '../../domain/services/id';
import {
  createDatabase,
  type AppDatabase,
} from '../../infrastructure/persistence/dexie-db';
import { DexieGroupRepository } from '../../infrastructure/persistence/repositories/dexie-group-repository';
import { DexieSettingsRepository } from '../../infrastructure/persistence/repositories/dexie-settings-repository';
import {
  DEFAULT_GROUP_IDS,
  seedDatabase,
} from '../../infrastructure/persistence/seeds';
import { DomainValidationError } from '../errors';
import {
  archiveGroup,
  createGroup,
  deleteGroup,
  restoreGroup,
} from './group-service';

const openDbs: AppDatabase[] = [];

async function setupSeeded() {
  const database = createDatabase(`test-${createId()}`);
  openDbs.push(database);
  await database.open();
  await seedDatabase(database);
  return {
    database,
    repos: {
      groups: new DexieGroupRepository(database),
      settings: new DexieSettingsRepository(database),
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

describe('group-service integration', () => {
  it('rechaza nombre vacío, duplicado insensible a tildes y rango de fechas inválido', async () => {
    const { repos } = await setupSeeded();

    await expect(
      createGroup(repos, {
        name: ' ',
        groupKind: 'personal',
        color: '#38BDF8',
        icon: 'wallet',
      }),
    ).rejects.toBeInstanceOf(DomainValidationError);

    await expect(
      createGroup(repos, {
        name: 'gastos emprendimiento',
        groupKind: 'business',
        color: '#10B981',
        icon: 'briefcase',
      }),
    ).rejects.toThrow('Ya existe un grupo activo con ese nombre.');

    await expect(
      createGroup(repos, {
        name: 'Feria Dulce',
        groupKind: 'event',
        color: '#F59E0B',
        icon: 'gift',
        startsOn: '2026-12-20',
        endsOn: '2026-12-10',
      }),
    ).rejects.toThrow('La fecha final no puede ser anterior');
  });

  it('genera slug único y permite archivar/restaurar grupos no predeterminados', async () => {
    const { repos } = await setupSeeded();

    const created = await createGroup(repos, {
      name: 'Gastos Cumpleaños',
      groupKind: 'event',
      color: '#A855F7',
      icon: 'cake',
    });
    expect(created.slug).toBe('gastos-cumpleanos');

    await expect(
      archiveGroup(repos, DEFAULT_GROUP_IDS.personal),
    ).rejects.toThrow('Elige otro grupo predeterminado');

    const archived = await archiveGroup(repos, created.id);
    expect(archived.isArchived).toBe(true);

    const restored = await restoreGroup(repos, created.id);
    expect(restored.isArchived).toBe(false);
  });

  it('bloquea deleteGroup si el grupo ya tiene asignaciones en allocations', async () => {
    const { database, repos } = await setupSeeded();

    const created = await createGroup(repos, {
      name: 'Proyecto Temporal',
      groupKind: 'event',
      color: '#38BDF8',
      icon: 'sparkles',
    });

    await database.allocations.add({
      id: createId(),
      expenseId: 'exp-1',
      groupId: created.id,
      categoryId: 'cat-otros',
      amountMinor: 15000,
    });

    await expect(deleteGroup(repos, created.id)).rejects.toThrow(
      'Este grupo tiene movimientos',
    );
  });
});
