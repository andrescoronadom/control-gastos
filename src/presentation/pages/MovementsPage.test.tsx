import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createExpense } from '../../application/expenses/expense-service';
import { createIncome } from '../../application/incomes/income-service';
import { DatabaseProvider } from '../../app/database-context';
import { createId } from '../../domain/services/id';
import {
  addDaysYmd,
  currentYearMonth,
  todayYmd,
} from '../../domain/services/period';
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
    incomes: new DexieIncomeRepository(database),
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

  await createIncome(
    repos,
    {
      amountMinor: 1500000,
      occurredOn: today,
      title: 'Sueldo Quincena',
      sourceTag: 'sueldo',
      groupId: DEFAULT_GROUP_IDS.personal,
      paymentMethod: 'transfer',
      savedAmountMinor: 150000,
      savedPct: 10,
    },
    { today },
  );

  return database;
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
    fireEvent.click(
      screen.getByRole('button', { name: 'Limpiar filtros' }),
    );
  });

  it('unifica ingresos y gastos en Lista, filtra por día en Calendario y muestra el panel Ingresos', async () => {
    const testDb = await setupWithTwoExpenses();
    const today = todayYmd();
    const otherDayInMonth = today.endsWith('-01')
      ? addDaysYmd(today, 1)
      : `${today.slice(0, 7)}-01`;

    render(
      <MemoryRouter initialEntries={['/movimientos']}>
        <DatabaseProvider database={testDb}>
          <MovementsPage />
        </DatabaseProvider>
      </MemoryRouter>,
    );

    // 1. Lista unificada muestra gastos e ingreso con "+"
    expect(await screen.findByText('Sueldo Quincena')).toBeInTheDocument();
    expect(screen.getAllByText('+$ 1.500.000').length).toBeGreaterThanOrEqual(
      1,
    );
    expect(screen.getByText('Panadería El Trigo')).toBeInTheDocument();

    // 2. Cambiar a Calendario y seleccionar otro día vacío vs. hoy
    fireEvent.click(screen.getByRole('radio', { name: 'Calendario' }));
    expect(
      await screen.findByRole('grid', {
        name: 'Calendario de movimientos del mes',
      }),
    ).toBeInTheDocument();
    expect(screen.getByText('Sueldo Quincena')).toBeInTheDocument();

    const emptyDayBtn = screen.getByRole('button', {
      name: new RegExp(`^${otherDayInMonth}: sin movimientos`),
    });
    fireEvent.click(emptyDayBtn);
    expect(
      await screen.findByText('Sin movimientos registrados en esta fecha.'),
    ).toBeInTheDocument();

    // 3. Cambiar a Ingresos
    fireEvent.click(screen.getByRole('radio', { name: 'Ingresos' }));
    expect(await screen.findByText('Ingresos del mes')).toBeInTheDocument();
    expect(screen.getByText('Entradas del mes')).toBeInTheDocument();
    expect(screen.getByText('Sueldo Quincena')).toBeInTheDocument();
  });
});
