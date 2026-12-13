import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createExpense } from '../../application/expenses/expense-service';
import { DatabaseProvider } from '../../app/database-context';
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
import { MovementsPage } from './MovementsPage';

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
      merchant: 'Panadería El Trigo',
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
      merchant: 'Farmacia Vida',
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

describe('MovementsPage', () => {
  it('lista gastos del periodo, filtra por búsqueda y muestra Limpiar filtros sin coincidencias', async () => {
    const testDb = await setupWithTwoExpenses();

    render(
      <MemoryRouter initialEntries={['/movimientos']}>
        <DatabaseProvider database={testDb}>
          <MovementsPage />
        </DatabaseProvider>
      </MemoryRouter>,
    );

    expect(
      await screen.findByText('Panadería El Trigo'),
    ).toBeInTheDocument();
    expect(screen.getByText('Farmacia Vida')).toBeInTheDocument();

    const searchInput = screen.getByLabelText(/Buscar comercio/i);
    fireEvent.change(searchInput, { target: { value: 'Farmacia' } });

    expect(screen.getByText('Farmacia Vida')).toBeInTheDocument();
    expect(screen.queryByText('Panadería El Trigo')).not.toBeInTheDocument();

    fireEvent.change(searchInput, { target: { value: 'zzzzz-no-existe' } });
    expect(
      screen.getByText('No hay gastos con estos filtros'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Limpiar filtros' }),
    ).toBeInTheDocument();
  });
});
