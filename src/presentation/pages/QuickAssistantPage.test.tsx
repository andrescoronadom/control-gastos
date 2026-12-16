import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DatabaseProvider } from '../../app/database-context';
import { createExpense } from '../../application/expenses/expense-service';
import { createId } from '../../domain/services/id';
import { currentYearMonth, todayYmd } from '../../domain/services/period';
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
import { QuickAssistantPage } from './QuickAssistantPage';

const openDbs: AppDatabase[] = [];

async function setupAssistantDb() {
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
      amountMinor: 65000,
      occurredOn: todayYmd(),
      merchant: 'Crepes & Waffles',
      paymentMethod: 'debit_card',
      groupId: DEFAULT_GROUP_IDS.personal,
      categoryId: 'cat-restaurante',
    },
    { today: todayYmd() },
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

describe('QuickAssistantPage', () => {
  it('responde consultas rápidas locales y guarda gasto desde lenguaje natural con source text_nl', async () => {
    const testDb = await setupAssistantDb();

    render(
      <MemoryRouter initialEntries={['/asistente']}>
        <DatabaseProvider database={testDb}>
          <QuickAssistantPage />
        </DatabaseProvider>
      </MemoryRouter>,
    );

    await screen.findByText(/Crepes & Waffles · \$\s?65\.000/);

    const topChip = screen.getByRole('button', {
      name: 'En qué gasté más',
    });
    fireEvent.click(topChip);

    expect(
      await screen.findByText(/Restaurante \(\$\s?65\.000\)/),
    ).toBeInTheDocument();

    const input = screen.getByLabelText('Anota o pregunta');
    fireEvent.change(input, { target: { value: 'almuerzo 38.000 nequi' } });
    fireEvent.click(screen.getByRole('button', { name: 'Procesar texto' }));

    expect(
      await screen.findByText('Confirmar movimiento detectado'),
    ).toBeInTheDocument();
    expect(screen.getByDisplayValue('38.000')).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: 'Confirmar y Guardar' }),
    );

    await waitFor(async () => {
      const expenses = await testDb.expenses.toArray();
      expect(expenses).toHaveLength(2);
      const added = expenses.find((e) => e.baseAmountMinor === 38000);
      expect(added?.source).toBe('text_nl');
      expect(added?.paymentMethod).toBe('transfer');
    });
  });

  it('degrada de forma segura cuando Web Speech API no está disponible', async () => {
    const testDb = await setupAssistantDb();

    render(
      <MemoryRouter initialEntries={['/asistente']}>
        <DatabaseProvider database={testDb}>
          <QuickAssistantPage />
        </DatabaseProvider>
      </MemoryRouter>,
    );

    const micBtn = await screen.findByRole('button', {
      name: 'Dictar por voz',
    });
    fireEvent.click(micBtn);

    const alert = await screen.findByRole('status');
    expect(
      within(alert).getByText(/no soporta dictado directo/i),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Anota o pregunta')).toBeEnabled();
  });
});
