import { afterEach, describe, expect, it } from 'vitest';
import { createId } from '../../domain/services/id';
import { todayYmd } from '../../domain/services/period';
import {
  createDatabase,
  type AppDatabase,
} from '../../infrastructure/persistence/dexie-db';
import { DexieCategoryRepository } from '../../infrastructure/persistence/repositories/dexie-category-repository';
import { DexieExpenseRepository } from '../../infrastructure/persistence/repositories/dexie-expense-repository';
import { DexieGroupRepository } from '../../infrastructure/persistence/repositories/dexie-group-repository';
import { DexieIncomePocketRepository } from '../../infrastructure/persistence/repositories/dexie-income-pocket-repository';
import { DexieIncomeRepository } from '../../infrastructure/persistence/repositories/dexie-income-repository';
import { DexieSettingsRepository } from '../../infrastructure/persistence/repositories/dexie-settings-repository';
import {
  DEFAULT_GROUP_IDS,
  DEFAULT_POCKET_IDS,
  seedDatabase,
} from '../../infrastructure/persistence/seeds';
import { DomainValidationError } from '../errors';
import { createExpense } from '../expenses/expense-service';
import { createIncome } from '../incomes/income-service';
import {
  archiveIncomePocket,
  createIncomePocket,
  deleteIncomePocket,
  restoreIncomePocket,
  updateIncomePocket,
} from './income-pocket-service';

const openDbs: AppDatabase[] = [];

async function setupSeeded() {
  const database = createDatabase(`test-${createId()}`);
  openDbs.push(database);
  await database.open();
  await seedDatabase(database);
  return {
    database,
    pocketRepo: new DexieIncomePocketRepository(database),
    expenseRepos: {
      expenses: new DexieExpenseRepository(database),
      groups: new DexieGroupRepository(database),
      categories: new DexieCategoryRepository(database),
      settings: new DexieSettingsRepository(database),
      incomePockets: new DexieIncomePocketRepository(database),
    },
    incomeRepos: {
      incomes: new DexieIncomeRepository(database),
      groups: new DexieGroupRepository(database),
      settings: new DexieSettingsRepository(database),
      incomePockets: new DexieIncomePocketRepository(database),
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

describe('income-pocket-service', () => {
  it('crea, actualiza, cambia bolsa predeterminada, archiva y restaura', async () => {
    const { pocketRepo } = await setupSeeded();

    const created = await createIncomePocket(pocketRepo, {
      name: 'Bolsa Caja Menor',
      description: 'Efectivo diario',
      kind: 'other',
      color: '#14B8A6',
      icon: 'wallet',
      isDefault: true,
    });

    expect(created.name).toBe('Bolsa Caja Menor');
    expect(created.isDefault).toBe(true);

    const prevDefault = await pocketRepo.getById(DEFAULT_POCKET_IDS.personal);
    expect(prevDefault?.isDefault).toBe(false);

    const updated = await updateIncomePocket(pocketRepo, created.id, {
      name: 'Bolsa Caja Diaria',
      kind: 'business',
      color: '#10B981',
      icon: 'briefcase',
    });
    expect(updated.name).toBe('Bolsa Caja Diaria');
    expect(updated.kind).toBe('business');

    await archiveIncomePocket(pocketRepo, created.id);
    const archived = await pocketRepo.getById(created.id);
    expect(archived?.isArchived).toBe(true);
    expect(archived?.isDefault).toBe(false);

    await restoreIncomePocket(pocketRepo, created.id);
    expect((await pocketRepo.getById(created.id))?.isArchived).toBe(false);
  });

  it('impide eliminar una bolsa con ingresos o gastos asociados pero permite eliminar si no tiene uso', async () => {
    const { database, pocketRepo, expenseRepos, incomeRepos } =
      await setupSeeded();
    const today = todayYmd();

    const tempPocket = await createIncomePocket(pocketRepo, {
      name: 'Bolsa Temporal',
      kind: 'other',
      color: '#64748B',
      icon: 'wallet',
    });

    await deleteIncomePocket(pocketRepo, tempPocket.id);
    expect(await pocketRepo.getById(tempPocket.id)).toBeUndefined();
    expect(
      await database.syncTombstones.get(`income_pocket:${tempPocket.id}`),
    ).toBeDefined();

    await createIncome(
      incomeRepos,
      {
        amountMinor: 500000,
        currency: 'COP',
        title: 'Venta torta',
        occurredOn: today,
        paymentMethod: 'transfer',
        incomePocketId: DEFAULT_POCKET_IDS.business,
      },
      { today },
    );

    await createExpense(
      expenseRepos,
      {
        amountMinor: 80000,
        occurredOn: today,
        merchant: 'Insumos Centro',
        paymentMethod: 'cash',
        groupId: DEFAULT_GROUP_IDS.business,
        categoryId: 'cat-insumos',
        incomePocketId: DEFAULT_POCKET_IDS.business,
      },
      { today },
    );

    await expect(
      deleteIncomePocket(pocketRepo, DEFAULT_POCKET_IDS.business),
    ).rejects.toThrow(DomainValidationError);
  });
});
