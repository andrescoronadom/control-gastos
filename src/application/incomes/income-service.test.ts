import { afterEach, describe, expect, it } from 'vitest';
import { createId } from '../../domain/services/id';
import {
  createDatabase,
  type AppDatabase,
} from '../../infrastructure/persistence/dexie-db';
import { DexieGroupRepository } from '../../infrastructure/persistence/repositories/dexie-group-repository';
import { DexieIncomeRepository } from '../../infrastructure/persistence/repositories/dexie-income-repository';
import { DexieRecurringRepository } from '../../infrastructure/persistence/repositories/dexie-recurring-repository';
import { DexieSettingsRepository } from '../../infrastructure/persistence/repositories/dexie-settings-repository';
import {
  DEFAULT_GROUP_IDS,
  seedDatabase,
} from '../../infrastructure/persistence/seeds';
import { DomainValidationError } from '../errors';
import { createIncome, deleteIncome, updateIncome } from './income-service';

const openDbs: AppDatabase[] = [];

async function setupSeeded() {
  const database = createDatabase(`test-${createId()}`);
  openDbs.push(database);
  await database.open();
  await seedDatabase(database);
  return {
    database,
    repos: {
      incomes: new DexieIncomeRepository(database),
      groups: new DexieGroupRepository(database),
      settings: new DexieSettingsRepository(database),
      recurring: new DexieRecurringRepository(database),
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

describe('income-service integration', () => {
  it('crea ingreso con ahorro y plantilla recurrente, permite editar y eliminar con tombstone', async () => {
    const { database, repos } = await setupSeeded();

    const { income, recurringTemplate } = await createIncome(
      repos,
      {
        amountMinor: 2_500_000,
        occurredOn: '2026-12-15',
        title: 'Sueldo quincena',
        sourceTag: 'sueldo',
        groupId: DEFAULT_GROUP_IDS.personal,
        paymentMethod: 'transfer',
        savedAmountMinor: 250_000,
        savedPct: 10,
        repeatFrequency: 'monthly',
      },
      { today: '2026-12-15' },
    );

    expect(income.baseAmountMinor).toBe(2_500_000);
    expect(income.savedAmountMinor).toBe(250_000);
    expect(income.savedPct).toBe(10);
    expect(recurringTemplate?.kind).toBe('income');
    expect(recurringTemplate?.nextDueOn).toBe('2027-01-15');
    expect(await database.incomes.count()).toBe(1);
    expect(await database.recurringTemplates.count()).toBe(1);

    const updated = await updateIncome(
      repos,
      income.id,
      {
        amountMinor: 3_000_000,
        occurredOn: '2026-12-15',
        title: 'Sueldo + Bono',
        groupId: DEFAULT_GROUP_IDS.personal,
        paymentMethod: 'transfer',
        savedAmountMinor: 450_000,
      },
      { today: '2026-12-15' },
    );
    expect(updated.savedPct).toBe(15);

    await deleteIncome(repos, income.id);
    expect(await database.incomes.count()).toBe(0);
    const tomb = await database.syncTombstones.get(`income:${income.id}`);
    expect(tomb?.entityType).toBe('income');
  });

  it('rechaza ahorro mayor que el ingreso o fecha futura', async () => {
    const { repos } = await setupSeeded();

    await expect(
      createIncome(
        repos,
        {
          amountMinor: 100_000,
          occurredOn: '2026-12-15',
          title: 'Freelance',
          groupId: DEFAULT_GROUP_IDS.personal,
          paymentMethod: 'transfer',
          savedAmountMinor: 150_000,
        },
        { today: '2026-12-15' },
      ),
    ).rejects.toBeInstanceOf(DomainValidationError);

    await expect(
      createIncome(
        repos,
        {
          amountMinor: 100_000,
          occurredOn: '2026-12-20',
          title: 'Freelance',
          groupId: DEFAULT_GROUP_IDS.personal,
          paymentMethod: 'transfer',
        },
        { today: '2026-12-15' },
      ),
    ).rejects.toBeInstanceOf(DomainValidationError);
  });

  it('permite crear un ingreso sin asociar grupo de gasto (groupId undefined)', async () => {
    const { repos } = await setupSeeded();

    const { income } = await createIncome(
      repos,
      {
        amountMinor: 500_000,
        occurredOn: '2026-12-15',
        title: 'Bono sin grupo',
        paymentMethod: 'transfer',
      },
      { today: '2026-12-15' },
    );

    expect(income.groupId).toBeUndefined();
    expect(income.baseAmountMinor).toBe(500_000);
  });
});
