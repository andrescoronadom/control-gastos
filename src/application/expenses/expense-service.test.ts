import { afterEach, describe, expect, it } from 'vitest';
import { createId } from '../../domain/services/id';
import {
  createDatabase,
  type AppDatabase,
} from '../../infrastructure/persistence/dexie-db';
import { DexieCategoryRepository } from '../../infrastructure/persistence/repositories/dexie-category-repository';
import { DexieExpenseRepository } from '../../infrastructure/persistence/repositories/dexie-expense-repository';
import { DexieGroupRepository } from '../../infrastructure/persistence/repositories/dexie-group-repository';
import { DexieSettingsRepository } from '../../infrastructure/persistence/repositories/dexie-settings-repository';
import {
  DEFAULT_GROUP_IDS,
  seedDatabase,
} from '../../infrastructure/persistence/seeds';
import { DomainValidationError } from '../errors';
import { archiveGroup } from '../management/group-service';
import { DuplicateExpenseError } from './errors';
import {
  createExpense,
  deleteExpense,
  updateExpense,
} from './expense-service';

const openDbs: AppDatabase[] = [];
const FIXED_TODAY = '2026-12-12';

async function setupSeeded() {
  const database = createDatabase(`test-${createId()}`);
  openDbs.push(database);
  await database.open();
  await seedDatabase(database);
  return {
    database,
    repos: {
      expenses: new DexieExpenseRepository(database),
      groups: new DexieGroupRepository(database),
      categories: new DexieCategoryRepository(database),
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

describe('expense-service integration', () => {
  it('crea un gasto y persiste su fila en allocations', async () => {
    const { database, repos } = await setupSeeded();

    const created = await createExpense(
      repos,
      {
        amountMinor: 45000,
        occurredOn: '2026-12-12',
        merchant: 'Restaurante El Sabor',
        paymentMethod: 'cash',
        groupId: DEFAULT_GROUP_IDS.personal,
        categoryId: 'cat-restaurante',
      },
      { today: FIXED_TODAY },
    );

    expect(created.totalAmountMinor).toBe(45000);
    expect(await database.expenses.count()).toBe(1);
    expect(await database.allocations.count()).toBe(1);
  });

  it('rechaza monto cero, comercio vacío, grupo archivado y fecha futura', async () => {
    const { repos } = await setupSeeded();

    await expect(
      createExpense(
        repos,
        {
          amountMinor: 0,
          occurredOn: '2026-12-12',
          merchant: 'Café',
          paymentMethod: 'cash',
          groupId: DEFAULT_GROUP_IDS.personal,
          categoryId: 'cat-restaurante',
        },
        { today: FIXED_TODAY },
      ),
    ).rejects.toBeInstanceOf(DomainValidationError);

    await expect(
      createExpense(
        repos,
        {
          amountMinor: 10000,
          occurredOn: '2026-12-12',
          merchant: ' ',
          paymentMethod: 'cash',
          groupId: DEFAULT_GROUP_IDS.personal,
          categoryId: 'cat-restaurante',
        },
        { today: FIXED_TODAY },
      ),
    ).rejects.toBeInstanceOf(DomainValidationError);

    await expect(
      createExpense(
        repos,
        {
          amountMinor: 10000,
          occurredOn: '2026-12-13',
          merchant: 'Panadería',
          paymentMethod: 'cash',
          groupId: DEFAULT_GROUP_IDS.personal,
          categoryId: 'cat-restaurante',
        },
        { today: FIXED_TODAY },
      ),
    ).rejects.toThrow('La fecha no puede ser futura.');

    await archiveGroup(repos, DEFAULT_GROUP_IDS.navidad);
    await expect(
      createExpense(
        repos,
        {
          amountMinor: 25000,
          occurredOn: '2026-12-12',
          merchant: 'Tienda Regalos',
          paymentMethod: 'cash',
          groupId: DEFAULT_GROUP_IDS.navidad,
          categoryId: 'cat-otros',
        },
        { today: FIXED_TODAY },
      ),
    ).rejects.toThrow('grupo válido y activo');
  });

  it('detecta duplicados, permite forzar con allowDuplicate, actualiza grupo y elimina allocations', async () => {
    const { database, repos } = await setupSeeded();

    const first = await createExpense(
      repos,
      {
        amountMinor: 32000,
        occurredOn: '2026-12-11',
        merchant: 'Insumos Dulces',
        paymentMethod: 'transfer',
        groupId: DEFAULT_GROUP_IDS.business,
        categoryId: 'cat-insumos',
      },
      { today: FIXED_TODAY },
    );

    await expect(
      createExpense(
        repos,
        {
          amountMinor: 32000,
          occurredOn: '2026-12-12',
          merchant: 'insumos dulces',
          paymentMethod: 'transfer',
          groupId: DEFAULT_GROUP_IDS.business,
          categoryId: 'cat-insumos',
        },
        { today: FIXED_TODAY },
      ),
    ).rejects.toBeInstanceOf(DuplicateExpenseError);

    const second = await createExpense(
      repos,
      {
        amountMinor: 32000,
        occurredOn: '2026-12-12',
        merchant: 'insumos dulces',
        paymentMethod: 'transfer',
        groupId: DEFAULT_GROUP_IDS.business,
        categoryId: 'cat-insumos',
      },
      { allowDuplicate: true, today: FIXED_TODAY },
    );
    expect(await database.expenses.count()).toBe(2);

    const updated = await updateExpense(
      repos,
      first.id,
      {
        amountMinor: 35000,
        occurredOn: '2026-12-11',
        merchant: 'Insumos Dulces',
        paymentMethod: 'debit_card',
        groupId: DEFAULT_GROUP_IDS.personal,
        categoryId: 'cat-mercado-hogar',
      },
      { today: FIXED_TODAY },
    );

    expect(updated.allocations).toHaveLength(1);
    expect(updated.allocations[0].groupId).toBe(DEFAULT_GROUP_IDS.personal);
    expect(
      await database.allocations.where('expenseId').equals(first.id).count(),
    ).toBe(1);

    await deleteExpense(repos, first.id);
    await deleteExpense(repos, second.id);
    expect(await database.expenses.count()).toBe(0);
    expect(await database.allocations.count()).toBe(0);
  });

  it('divide una factura entre varios grupos, valida suma exacta y actualiza asignaciones', async () => {
    const { database, repos } = await setupSeeded();

    await expect(
      createExpense(
        repos,
        {
          amountMinor: 100000,
          occurredOn: '2026-12-12',
          merchant: 'PriceSmart Mixto',
          paymentMethod: 'credit_card',
          groupId: DEFAULT_GROUP_IDS.business,
          categoryId: 'cat-insumos',
          allocations: [
            {
              groupId: DEFAULT_GROUP_IDS.business,
              categoryId: 'cat-insumos',
              amountMinor: 50000,
            },
            {
              groupId: DEFAULT_GROUP_IDS.personal,
              categoryId: 'cat-mercado-hogar',
              amountMinor: 40000,
            },
          ],
        },
        { today: FIXED_TODAY },
      ),
    ).rejects.toThrow(/no coincide exactamente/i);

    const created = await createExpense(
      repos,
      {
        amountMinor: 100000,
        occurredOn: '2026-12-12',
        merchant: 'PriceSmart Mixto',
        paymentMethod: 'credit_card',
        groupId: DEFAULT_GROUP_IDS.business,
        categoryId: 'cat-insumos',
        allocations: [
          {
            groupId: DEFAULT_GROUP_IDS.business,
            categoryId: 'cat-insumos',
            amountMinor: 65000,
            memo: 'Mantequilla y harina',
          },
          {
            groupId: DEFAULT_GROUP_IDS.personal,
            categoryId: 'cat-mercado-hogar',
            amountMinor: 35000,
            memo: 'Mercado casa',
          },
        ],
      },
      { today: FIXED_TODAY },
    );

    expect(created.allocations).toHaveLength(2);
    expect(
      await database.allocations.where('expenseId').equals(created.id).count(),
    ).toBe(2);

    const updated = await updateExpense(
      repos,
      created.id,
      {
        amountMinor: 120000,
        occurredOn: '2026-12-12',
        merchant: 'PriceSmart Mixto',
        paymentMethod: 'credit_card',
        groupId: DEFAULT_GROUP_IDS.business,
        categoryId: 'cat-insumos',
        allocations: [
          {
            groupId: DEFAULT_GROUP_IDS.business,
            categoryId: 'cat-insumos',
            amountMinor: 80000,
          },
          {
            groupId: DEFAULT_GROUP_IDS.personal,
            categoryId: 'cat-mercado-hogar',
            amountMinor: 40000,
          },
        ],
      },
      { allowDuplicate: true, today: FIXED_TODAY },
    );

    expect(updated.totalAmountMinor).toBe(120000);
    const dbAllocs = await database.allocations
      .where('expenseId')
      .equals(created.id)
      .toArray();
    expect(dbAllocs).toHaveLength(2);
    expect(dbAllocs.reduce((sum, a) => sum + a.amountMinor, 0)).toBe(120000);
  });
});
