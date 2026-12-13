import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DatabaseProvider } from '../../app/database-context';
import { createId } from '../../domain/services/id';
import {
  createDatabase,
  type AppDatabase,
} from '../../infrastructure/persistence/dexie-db';
import {
  DEFAULT_GROUP_IDS,
  seedDatabase,
} from '../../infrastructure/persistence/seeds';
import { useFilterStore } from '../state/filter-store';
import { ManualExpensePage } from './ManualExpensePage';

const openDbs: AppDatabase[] = [];

async function createSeededTestDb(): Promise<AppDatabase> {
  const database = createDatabase(`test-${createId()}`);
  openDbs.push(database);
  await database.open();
  await seedDatabase(database);
  return database;
}

beforeEach(() => {
  window.localStorage.clear();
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

describe('ManualExpensePage', () => {
  it('registra un gasto manual completo y lo persiste en IndexedDB', async () => {
    const testDb = await createSeededTestDb();

    render(
      <MemoryRouter initialEntries={['/gastos/nuevo']}>
        <DatabaseProvider database={testDb}>
          <Routes>
            <Route path="/gastos/nuevo" element={<ManualExpensePage />} />
          </Routes>
        </DatabaseProvider>
      </MemoryRouter>,
    );

    const amountInput = await screen.findByLabelText(/Monto del gasto/i);
    fireEvent.change(amountInput, { target: { value: '45000' } });

    const merchantInput = screen.getByLabelText(/Dónde o en qué gastaste/i);
    fireEvent.change(merchantInput, { target: { value: 'Almuerzo Centro' } });

    const restaurantChip = await screen.findByRole('radio', {
      name: 'Restaurante',
    });
    fireEvent.click(restaurantChip);

    fireEvent.click(screen.getByRole('button', { name: 'Guardar Gasto' }));

    expect(await screen.findByText('Gasto guardado')).toBeInTheDocument();
    expect(await testDb.expenses.count()).toBe(1);
  });

  it('restaura un borrador previo desde localStorage', async () => {
    const testDb = await createSeededTestDb();
    window.localStorage.setItem(
      'draft:manual-expense',
      JSON.stringify({
        amountText: '82000',
        occurredOn: '2026-12-12',
        groupId: DEFAULT_GROUP_IDS.personal,
        categoryId: 'cat-restaurante',
        paymentMethod: 'cash',
        merchant: 'Cena Pendiente',
        note: '',
      }),
    );

    render(
      <MemoryRouter initialEntries={['/gastos/nuevo']}>
        <DatabaseProvider database={testDb}>
          <Routes>
            <Route path="/gastos/nuevo" element={<ManualExpensePage />} />
          </Routes>
        </DatabaseProvider>
      </MemoryRouter>,
    );

    expect(
      await screen.findByText('Recuperamos tu borrador sin guardar'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/Monto del gasto/i)).toHaveValue('82000');
  });
});
