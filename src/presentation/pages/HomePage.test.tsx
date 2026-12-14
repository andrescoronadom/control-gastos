import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DatabaseProvider } from '../../app/database-context';
import { createExpense } from '../../application/expenses/expense-service';
import { createId } from '../../domain/services/id';
import { todayYmd } from '../../domain/services/period';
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
import { HomePage } from './HomePage';

const openDbs: AppDatabase[] = [];

async function setupWithTwoExpenses() {
  const database = createDatabase(`test-${createId()}`);
  openDbs.push(database);
  await database.open();
  await seedDatabase(database);

  const repos = {
    expenses: new DexieExpenseRepository(database),
    groups: new DexieGroupRepository(database),
    categories: new DexieCategoryRepository(database),
    settings: new DexieSettingsRepository(database),
  };

  const today = todayYmd();

  await createExpense(
    repos,
    {
      amountMinor: 50000,
      occurredOn: today,
      merchant: 'Harinas del Norte',
      paymentMethod: 'cash',
      groupId: DEFAULT_GROUP_IDS.business,
      categoryId: 'cat-insumos',
    },
    { today },
  );

  await createExpense(
    repos,
    {
      amountMinor: 30000,
      occurredOn: today,
      merchant: 'Droguería Central',
      paymentMethod: 'debit_card',
      groupId: DEFAULT_GROUP_IDS.personal,
      categoryId: 'cat-medicamentos',
    },
    { today },
  );

  return database;
}

beforeEach(() => {
  useFilterStore.setState({ groupId: 'all', period: 'month' });
});

afterEach(async () => {
  while (openDbs.length > 0) {
    const database = openDbs.pop();
    if (database) {
      await database.delete();
    }
  }
});

describe('HomePage', () => {
  it('filtra Últimos movimientos por grupo ocultando los de otros grupos y evitando filas en $ 0', async () => {
    const testDb = await setupWithTwoExpenses();

    render(
      <MemoryRouter initialEntries={['/']}>
        <DatabaseProvider database={testDb}>
          <HomePage />
        </DatabaseProvider>
      </MemoryRouter>,
    );

    const recentSection = await screen.findByRole('region', {
      name: 'Últimos movimientos',
    });
    expect(within(recentSection).getByText('Harinas del Norte')).toBeInTheDocument();
    expect(within(recentSection).getByText('Droguería Central')).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: 'Gastos Emprendimiento' }),
    );

    const filteredSection = await screen.findByRole('region', {
      name: 'Últimos movimientos',
    });
    expect(
      within(filteredSection).getByText('Harinas del Norte'),
    ).toBeInTheDocument();
    expect(
      within(filteredSection).queryByText('Droguería Central'),
    ).not.toBeInTheDocument();
    expect(within(filteredSection).queryByText('$ 0')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Gastos Navidad' }));

    expect(
      await screen.findByText('Aún no hay movimientos en Gastos Navidad'),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Ver todos' }));

    const restoredSection = await screen.findByRole('region', {
      name: 'Últimos movimientos',
    });
    expect(
      within(restoredSection).getByText('Harinas del Norte'),
    ).toBeInTheDocument();
    expect(
      within(restoredSection).getByText('Droguería Central'),
    ).toBeInTheDocument();
  });
});
