import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DatabaseProvider } from '../../app/database-context';
import { createExpense } from '../../application/expenses/expense-service';
import type { IPdfStatementExtractor } from '../../domain/ports/pdf-importer';
import { createId } from '../../domain/services/id';
import { currentYearMonth } from '../../domain/services/period';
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
import { useFilterStore } from '../state/filter-store';
import { ImportPdfPage } from './ImportPdfPage';

const openDbs: AppDatabase[] = [];

async function setupImportDb() {
  const db = createDatabase(`test-${createId()}`);
  openDbs.push(db);
  await db.open();
  await seedDatabase(db);

  const repos = {
    expenses: new DexieExpenseRepository(db),
    groups: new DexieGroupRepository(db),
    categories: new DexieCategoryRepository(db),
    settings: new DexieSettingsRepository(db),
  };

  await createExpense(
    repos,
    {
      amountMinor: 18500,
      occurredOn: '2026-12-10',
      merchant: 'Juan Valdez',
      paymentMethod: 'credit_card',
      groupId: DEFAULT_GROUP_IDS.personal,
      categoryId: 'cat-restaurante',
    },
    { today: '2026-12-15' },
  );

  return db;
}

beforeEach(() => {
  useFilterStore.setState({
    groupId: 'all',
    period: 'month',
    selectedYm: currentYearMonth(),
  });
});

afterEach(async () => {
  while (openDbs.length > 0) {
    const db = openDbs.pop();
    if (db) await db.delete();
  }
});

describe('ImportPdfPage', () => {
  it('detecta duplicados, permite seleccionar filas e importa solo las marcadas en IndexedDB', async () => {
    const testDb = await setupImportDb();

    const mockExtractor: IPdfStatementExtractor = {
      async extract() {
        return {
          mode: 'statement_batch',
          pageCount: 1,
          movements: [
            {
              tempId: 'row-dup',
              occurredOn: '2026-12-10',
              description: 'Juan Valdez',
              amountMinor: 18500,
              kind: 'expense',
              paymentMethod: 'credit_card',
              suggestedCategoryId: 'cat-restaurante',
            },
            {
              tempId: 'row-new',
              occurredOn: '2026-12-12',
              description: 'Exito Envigado',
              amountMinor: 92000,
              kind: 'expense',
              paymentMethod: 'credit_card',
              suggestedCategoryId: 'cat-mercado-hogar',
            },
          ],
        };
      },
    };

    render(
      <MemoryRouter initialEntries={['/importar-pdf']}>
        <DatabaseProvider database={testDb}>
          <ImportPdfPage extractor={mockExtractor} />
        </DatabaseProvider>
      </MemoryRouter>,
    );

    const fileInput = screen.getByLabelText('Archivo PDF (.pdf)');
    const file = new File(['%PDF-1.4'], 'extracto-dic.pdf', {
      type: 'application/pdf',
    });
    fireEvent.change(fileInput, { target: { files: [file] } });

    expect(await screen.findByText('Posible duplicado')).toBeInTheDocument();
    expect(screen.getByText('Exito Envigado')).toBeInTheDocument();

    const importBtn = screen.getByRole('button', {
      name: /Importar 1 movimiento/i,
    });
    fireEvent.click(importBtn);

    await waitFor(async () => {
      const expenses = await testDb.expenses.toArray();
      expect(expenses).toHaveLength(2);
      const imported = expenses.find((e) => e.merchant === 'Exito Envigado');
      expect(imported?.source).toBe('pdf_import');
    });

    expect(
      await screen.findByText(/Importación completada/i),
    ).toBeInTheDocument();
  });
});
