import { afterEach, describe, expect, it } from 'vitest';
import {
  confirmRecurringExpense,
  createRecurringTemplate,
} from '../../application/management/recurring-service';
import {
  createDatabase,
  type AppDatabase,
} from '../../infrastructure/persistence/dexie-db';
import { DexieCategoryRepository } from '../../infrastructure/persistence/repositories/dexie-category-repository';
import { DexieExpenseRepository } from '../../infrastructure/persistence/repositories/dexie-expense-repository';
import { DexieGroupRepository } from '../../infrastructure/persistence/repositories/dexie-group-repository';
import { DexieRecurringRepository } from '../../infrastructure/persistence/repositories/dexie-recurring-repository';
import { DexieSettingsRepository } from '../../infrastructure/persistence/repositories/dexie-settings-repository';
import {
  DEFAULT_GROUP_IDS,
  seedDatabase,
} from '../../infrastructure/persistence/seeds';
import { createId } from './id';
import { advanceRecurringDate, isRecurringDue } from './recurring-schedule';

const openDbs: AppDatabase[] = [];

afterEach(async () => {
  while (openDbs.length > 0) {
    const database = openDbs.pop();
    if (database) {
      await database.delete();
    }
  }
});

describe('recurring-schedule', () => {
  it('avanza correctamente fechas semanales, quincenales, mensuales con tope de fin de mes y anuales', () => {
    expect(advanceRecurringDate('2026-12-01', 'weekly')).toBe('2026-12-08');
    expect(advanceRecurringDate('2026-12-01', 'biweekly')).toBe('2026-12-15');
    expect(advanceRecurringDate('2026-01-31', 'monthly')).toBe('2026-02-28');
    expect(advanceRecurringDate('2026-12-15', 'monthly')).toBe('2027-01-15');
    expect(advanceRecurringDate('2024-02-29', 'yearly')).toBe('2025-02-28');
    expect(
      isRecurringDue({ isActive: true, nextDueOn: '2026-12-12' }, '2026-12-12'),
    ).toBe(true);
    expect(
      isRecurringDue({ isActive: false, nextDueOn: '2026-12-12' }, '2026-12-12'),
    ).toBe(false);
  });

  it('confirma una plantilla recurrente creando el Expense y avanzando nextDueOn', async () => {
    const database = createDatabase(`test-${createId()}`);
    openDbs.push(database);
    await database.open();
    await seedDatabase(database);

    const repos = {
      recurring: new DexieRecurringRepository(database),
      expenses: new DexieExpenseRepository(database),
      groups: new DexieGroupRepository(database),
      categories: new DexieCategoryRepository(database),
      settings: new DexieSettingsRepository(database),
    };

    const template = await createRecurringTemplate(repos, {
      title: 'Internet Taller',
      merchant: 'Movistar Fibra',
      amountMinor: 95000,
      groupId: DEFAULT_GROUP_IDS.business,
      categoryId: 'cat-servicios',
      paymentMethod: 'transfer',
      frequency: 'monthly',
      nextDueOn: '2026-12-12',
      isActive: true,
    });

    const result = await confirmRecurringExpense(repos, template.id, {
      today: '2026-12-12',
    });

    expect(result.expense.source).toBe('recurring');
    expect(result.expense.totalAmountMinor).toBe(95000);
    expect(result.template.nextDueOn).toBe('2027-01-12');
    expect(await database.expenses.count()).toBe(1);
    expect(await database.allocations.count()).toBe(1);
  });
});
