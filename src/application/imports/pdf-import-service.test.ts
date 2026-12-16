import { afterEach, describe, expect, it } from 'vitest';
import type { IPdfStatementExtractor } from '../../domain/ports/pdf-importer';
import { createId } from '../../domain/services/id';
import {
  createDatabase,
  type AppDatabase,
} from '../../infrastructure/persistence/dexie-db';
import { DexieCategoryRepository } from '../../infrastructure/persistence/repositories/dexie-category-repository';
import { DexieExpenseRepository } from '../../infrastructure/persistence/repositories/dexie-expense-repository';
import { DexieGroupRepository } from '../../infrastructure/persistence/repositories/dexie-group-repository';
import { DexieIncomeRepository } from '../../infrastructure/persistence/repositories/dexie-income-repository';
import { DexieSettingsRepository } from '../../infrastructure/persistence/repositories/dexie-settings-repository';
import {
  DEFAULT_GROUP_IDS,
  seedDatabase,
} from '../../infrastructure/persistence/seeds';
import { createExpense } from '../expenses/expense-service';
import {
  analyzePdfStatement,
  commitPdfImportBatch,
} from './pdf-import-service';

const openDbs: AppDatabase[] = [];

async function setupRepos() {
  const db = createDatabase(`test-${createId()}`);
  openDbs.push(db);
  await db.open();
  await seedDatabase(db);

  const repos = {
    expenses: new DexieExpenseRepository(db),
    incomes: new DexieIncomeRepository(db),
    groups: new DexieGroupRepository(db),
    categories: new DexieCategoryRepository(db),
    settings: new DexieSettingsRepository(db),
  };

  return { db, repos };
}

afterEach(async () => {
  while (openDbs.length > 0) {
    const db = openDbs.pop();
    if (db) await db.delete();
  }
});

describe('pdf-import-service', () => {
  it('detecta posibles duplicados vs gastos existentes y solo importa filas marcadas', async () => {
    const { db, repos } = await setupRepos();
    const today = '2026-12-15';

    await createExpense(
      repos,
      {
        amountMinor: 45000,
        occurredOn: '2026-12-10',
        merchant: 'Juan Valdez',
        paymentMethod: 'credit_card',
        groupId: DEFAULT_GROUP_IDS.personal,
        categoryId: 'cat-restaurante',
      },
      { today },
    );

    const mockExtractor: IPdfStatementExtractor = {
      async extract() {
        return {
          mode: 'statement_batch',
          pageCount: 1,
          movements: [
            {
              tempId: 'm1',
              occurredOn: '2026-12-10',
              description: 'JUAN VALDEZ',
              amountMinor: 45000,
              kind: 'expense',
              paymentMethod: 'credit_card',
              suggestedCategoryId: 'cat-restaurante',
            },
            {
              tempId: 'm2',
              occurredOn: '2026-12-12',
              description: 'Uber Colombia',
              amountMinor: 22000,
              kind: 'expense',
              paymentMethod: 'credit_card',
              suggestedCategoryId: 'cat-transporte',
            },
            {
              tempId: 'm3',
              occurredOn: '2026-12-14',
              description: 'Abono Freelance',
              amountMinor: 300000,
              kind: 'income',
              paymentMethod: 'transfer',
            },
          ],
        };
      },
    };

    const file = new File(['%PDF-1.4'], 'extracto.pdf', {
      type: 'application/pdf',
    });

    const analysis = await analyzePdfStatement(file, repos, mockExtractor);

    expect(analysis.rows).toHaveLength(3);
    expect(analysis.rows[0].isPossibleDuplicate).toBe(true);
    expect(analysis.rows[0].selected).toBe(false);
    expect(analysis.rows[1].isPossibleDuplicate).toBe(false);
    expect(analysis.rows[1].selected).toBe(true);
    expect(analysis.rows[2].selected).toBe(true);

    const summary = await commitPdfImportBatch(repos, analysis.rows, { today });
    expect(summary.importedExpenses).toBe(1);
    expect(summary.importedIncomes).toBe(1);
    expect(summary.totalAmountMinor).toBe(322000);

    const savedExpenses = await db.expenses.toArray();
    expect(savedExpenses).toHaveLength(2);
    const importedExp = savedExpenses.find((e) => e.merchant === 'Uber Colombia');
    expect(importedExp?.source).toBe('pdf_import');

    const savedIncomes = await db.incomes.toArray();
    expect(savedIncomes).toHaveLength(1);
    expect(savedIncomes[0].title).toBe('Abono Freelance');
  });
});
